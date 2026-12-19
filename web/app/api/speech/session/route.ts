import { NextResponse } from "next/server";
import { getTomStore, newSessionId, readSession, sessionCookie } from "@/lib/tom/server";
import { DEFAULT_TOM_VOICE_ID, MAX_CONVERSATION_SECONDS } from "@/lib/speech/agent";
import { speechKey } from "@/lib/speech/eleven";
import { takeConversation } from "@/lib/speech/limits";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/speech/session: mint a short-lived WebRTC token for one realtime conversation with Tom.
// The ElevenLabs key stays on the server. Rate limited per visitor session and per day.
export async function POST(req: Request) {
  const existing = readSession(req);
  const sid = existing ?? newSessionId();
  const reply = (body: unknown, status = 200) => {
    const res = NextResponse.json(body, { status });
    if (!existing) res.headers.append("set-cookie", sessionCookie(sid));
    return res;
  };
  const key = speechKey();
  const agentId = process.env.ELEVENLABS_AGENT_ID;
  if (!key || !agentId) return reply({ ok: false, error: "voice is not configured" }, 503);
  const gate = await takeConversation(getTomStore(), sid);
  if (gate === "session") return reply({ ok: false, error: "too many conversations, wait a few minutes" }, 429);
  if (gate === "daily") return reply({ ok: false, error: "today's voice budget is spent; type to Tom instead" }, 429);
  const res = await fetch(`https://api.elevenlabs.io/v1/convai/conversation/token?agent_id=${encodeURIComponent(agentId)}`, {
    headers: { "xi-api-key": key },
    signal: AbortSignal.timeout(10000),
  }).catch(() => null);
  if (!res?.ok) {
    console.info(`[speech] token failed status=${res?.status ?? "network"}`);
    return reply({ ok: false, error: "voice provider unavailable; type to Tom instead" }, 502);
  }
  const { token } = (await res.json()) as { token: string };
  return reply({ ok: true, token, voice_id: process.env.TOM_VOICE_ID || DEFAULT_TOM_VOICE_ID, max_seconds: MAX_CONVERSATION_SECONDS });
}

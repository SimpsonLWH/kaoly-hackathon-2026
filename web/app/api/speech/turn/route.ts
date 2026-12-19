import { NextResponse } from "next/server";
import { getTomDeps, newSessionId, readSession, sessionCookie } from "@/lib/tom/server";
import { runDispatch } from "@/lib/dispatch/run";
import { MAX_TTS_CHARS, normalizeLang, speechKey, synthesize, transcribe, voiceFor } from "@/lib/speech/eleven";
import { MAX_AUDIO_BYTES, takeChars, takeTurn } from "@/lib/speech/limits";
import { AI_LABEL } from "@/lib/speech/reply";
import { runTurn } from "@/lib/speech/turn";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// POST /api/speech/turn (multipart form).
//   audio: recorded speech (webm/ogg/mp4/wav/mp3), or text: typed fallback when there is no microphone.
//   lang (optional): "fr" | "en" hint for typed text.
//   speak (optional): "0" to skip text to speech.
//   route (optional): the home composer's routing pick (tom | billing | dispatch | parts | bottleneck | ask).
//   request_id (optional): one id per composer send; a breakdown described with a new id opens a new case.
// Returns { ok, transcript, language, reply, say, card, ai_label, action, case_id, view, audio_base64, audio_mime, audio_error }.
export async function POST(req: Request) {
  const existing = readSession(req);
  const sid = existing ?? newSessionId();
  const withCookie = (res: NextResponse) => {
    if (!existing) res.headers.append("set-cookie", sessionCookie(sid));
    return res;
  };
  const fail = (status: number, error: string) => withCookie(NextResponse.json({ ok: false, error }, { status }));

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return fail(400, "send multipart form data with an audio or text field");
  }
  const deps = getTomDeps();
  if (!(await takeTurn(deps.store, sid))) return fail(429, "too many spoken turns, wait a few minutes");

  const key = speechKey();
  const audio = form.get("audio");
  const typed = typeof form.get("text") === "string" ? String(form.get("text")) : "";
  let text = typed;
  let lang = normalizeLang(typeof form.get("lang") === "string" ? String(form.get("lang")) : null, typed);

  if (audio instanceof Blob && audio.size > 0) {
    if (audio.size > MAX_AUDIO_BYTES) return fail(413, "recording too long");
    if (!key) return fail(503, "speech is not configured; type your message instead");
    try {
      const t = await transcribe(key, audio, (audio as File).name || "speech.webm");
      text = t.text;
      lang = t.language;
    } catch (e) {
      console.info(`[speech] stt failed reason=${(e as Error).message}`);
      return fail(502, "could not transcribe the recording; type your message instead");
    }
  } else if (!typed.trim()) {
    return fail(400, "send an audio file or a text field");
  }

  const route = typeof form.get("route") === "string" ? String(form.get("route")) : null;
  const requestId = typeof form.get("request_id") === "string" ? String(form.get("request_id")).slice(0, 64) : null;
  const turn = await runTurn(deps, sid, text, lang, route, requestId, form.get("speak") === "0" && !audio ? "chat" : "voice");
  if (turn.action === "accepted") await runDispatch().catch(() => []);

  let audio_base64: string | null = null;
  let audio_error: string | null = null;
  if (form.get("speak") !== "0") {
    const say = turn.reply.slice(0, MAX_TTS_CHARS);
    if (!key) audio_error = "speech not configured";
    else if (!(await takeChars(deps.store, say.length))) audio_error = "daily voice budget spent";
    else {
      try {
        audio_base64 = Buffer.from(await synthesize(key, say, turn.language, voiceFor(turn.employee))).toString("base64");
      } catch (e) {
        audio_error = "voice provider failed";
        console.info(`[speech] tts failed reason=${(e as Error).message}`);
      }
    }
  }
  console.info(`[speech] turn action=${turn.action} intent=${turn.intent} lang=${turn.language} chars=${turn.reply.length} audio=${audio_base64 ? "yes" : "no"}`);

  return withCookie(NextResponse.json({
    ok: true,
    transcript: turn.transcript,
    language: turn.language,
    reply: turn.reply,
    ai_label: AI_LABEL[turn.language],
    action: turn.action,
    intent: turn.intent,
    case_id: turn.case_id,
    employee: turn.employee,
    employee_name: turn.employee_name,
    employee_role: turn.employee_role,
    view: turn.view,
    say: turn.reply,
    card: turn.card,
    audio_base64,
    audio_mime: audio_base64 ? "audio/mpeg" : null,
    audio_error,
  }));
}

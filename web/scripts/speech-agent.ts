// Create or update the AI team ElevenLabs voice agent and its client tools.
// Usage: ELEVENLABS_API_KEY=... [ELEVENLABS_AGENT_ID=...] [TOM_VOICE_ID=...] npx tsx scripts/speech-agent.ts
// Prints the agent id (not a secret). Store it as ELEVENLABS_AGENT_ID on Vercel.
import { ALL_TOOL_NAMES, DEFAULT_TOM_VOICE_ID, TOOL_CONFIGS, agentBody } from "../lib/speech/agent";

const API = "https://api.elevenlabs.io/v1/convai";
const key = process.env.ELEVENLABS_API_KEY;
if (!key) throw new Error("ELEVENLABS_API_KEY is not set");
const h = { "xi-api-key": key, "content-type": "application/json" };

async function call(method: string, path: string, body?: unknown) {
  const res = await fetch(`${API}${path}`, { method, headers: h, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status}: ${text.slice(0, 800)}`);
  return text ? JSON.parse(text) : {};
}

async function main() {
  const agentId = process.env.ELEVENLABS_AGENT_ID;
  const existing: string[] = agentId ? ((await call("GET", `/agents/${agentId}`)).conversation_config?.agent?.prompt?.tool_ids ?? []) : [];
  const byName = new Map<string, string>();
  for (const id of existing) {
    const t = await call("GET", `/tools/${id}`).catch(() => null);
    if (t?.tool_config?.name) byName.set(t.tool_config.name, id);
  }
  const ids: string[] = [];
  for (const name of ALL_TOOL_NAMES) {
    const id = byName.get(name);
    if (id) {
      await call("PATCH", `/tools/${id}`, { tool_config: TOOL_CONFIGS[name] });
      ids.push(id);
    } else ids.push((await call("POST", "/tools", { tool_config: TOOL_CONFIGS[name] })).id);
  }
  const body = agentBody(ids, process.env.TOM_VOICE_ID || DEFAULT_TOM_VOICE_ID, process.env.GABE_VOICE_ID || undefined);
  if (agentId) {
    await call("PATCH", `/agents/${agentId}`, body);
    const back = await call("GET", `/agents/${agentId}`);
    const voices = (back.conversation_config?.tts?.supported_voices ?? []).map((v: { label?: string }) => v.label);
    console.log(`updated agent ${agentId}; tools=${ids.length}; supported_voices=${JSON.stringify(voices)}`);
  } else {
    const r = await call("POST", "/agents/create", body);
    console.log(`created agent ${r.agent_id}`);
  }
}
main().catch((e) => { console.error(e.message); process.exit(1); });

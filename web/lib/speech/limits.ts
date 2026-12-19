// Quota guards for spoken turns. Counters live in the shared store, so they hold across serverless instances.
import type { Store } from "../contract";

export const TURNS_PER_WINDOW = 20; // per visitor session
export const WINDOW_MS = 10 * 60 * 1000;
export const DAILY_TTS_CHARS = 25000; // whole site; the ElevenLabs plan has about 130k characters a month
export const MAX_AUDIO_BYTES = 3 * 1024 * 1024; // about 2 minutes of opus audio; Vercel caps bodies at 4.5 MB

export async function takeTurn(store: Store, sessionId: string, now = Date.now()): Promise<boolean> {
  const n = await store.incrBy(`speech:turns:${sessionId}:${Math.floor(now / WINDOW_MS)}`, 1);
  return n <= TURNS_PER_WINDOW;
}

/** Reserve characters for one TTS call. Returns false when today's budget is spent. */
export async function takeChars(store: Store, chars: number, now = new Date()): Promise<boolean> {
  const n = await store.incrBy(`speech:tts_chars:${now.toISOString().slice(0, 10)}`, chars);
  return n <= DAILY_TTS_CHARS;
}

export const CONVERSATIONS_PER_WINDOW = 4; // per visitor session, per 10 minutes
export const DAILY_CONVERSATIONS = 40; // whole site, each capped at MAX_CONVERSATION_SECONDS
export const TOOL_CALLS_PER_WINDOW = 30;

export async function takeConversation(store: Store, sessionId: string, now = new Date()): Promise<"ok" | "session" | "daily"> {
  const s = await store.incrBy(`speech:convs:${sessionId}:${Math.floor(now.getTime() / WINDOW_MS)}`, 1);
  if (s > CONVERSATIONS_PER_WINDOW) return "session";
  const d = await store.incrBy(`speech:convs_day:${now.toISOString().slice(0, 10)}`, 1);
  return d > DAILY_CONVERSATIONS ? "daily" : "ok";
}

export async function takeToolCall(store: Store, sessionId: string, now = Date.now()): Promise<boolean> {
  return (await store.incrBy(`speech:tools:${sessionId}:${Math.floor(now / WINDOW_MS)}`, 1)) <= TOOL_CALLS_PER_WINDOW;
}

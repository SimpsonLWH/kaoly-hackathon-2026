// ElevenLabs calls for Tom's spoken voice. Server side only: the key never reaches the browser.
// Speech to text: Scribe. Text to speech: a multilingual model that speaks French and English with one voice.
export const STT_MODEL = "scribe_v1";
export const TTS_MODEL = "eleven_flash_v2_5"; // multilingual (fr, en), low latency, half the credits of v2
export const DEFAULT_VOICE_ID = "cjVigY5qzO86Huf0OWal"; // premade "Eric", calm male voice; override with ELEVENLABS_VOICE_ID
export const MAX_TTS_CHARS = 450;

const API = "https://api.elevenlabs.io/v1";

export interface Transcript {
  text: string;
  language: "fr" | "en";
}

export function speechKey(): string | null {
  return process.env.ELEVENLABS_API_KEY || null;
}

/** Scribe returns ISO 639-1 or 639-3 codes. Tom answers in French or English only. */
export function normalizeLang(code: string | null | undefined, text = ""): "fr" | "en" {
  const c = (code ?? "").toLowerCase();
  if (c.startsWith("fr")) return "fr";
  if (c.startsWith("en")) return "en";
  return /[éèàùçê]|\b(le|la|les|mon|ma|est|une|un|bonjour|devis|panne)\b/i.test(text) ? "fr" : "en";
}

export async function transcribe(key: string, audio: Blob, filename = "speech.webm"): Promise<Transcript> {
  const form = new FormData();
  form.append("model_id", STT_MODEL);
  form.append("file", audio, filename);
  form.append("tag_audio_events", "false");
  const res = await fetch(`${API}/speech-to-text`, {
    method: "POST",
    headers: { "xi-api-key": key },
    body: form,
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`stt_http_${res.status}`);
  const j = (await res.json()) as { text?: string; language_code?: string };
  const text = (j.text ?? "").trim();
  return { text, language: normalizeLang(j.language_code, text) };
}

/** Returns MP3 bytes. Text is cut to MAX_TTS_CHARS to protect the character quota. */
/** Tom speaks with TOM_VOICE_ID; Billing chaser, Dispatch and Parts coordinator speak with GABE_VOICE_ID. */
export function voiceFor(employee: string | null | undefined): string {
  const tom = process.env.TOM_VOICE_ID || process.env.ELEVENLABS_VOICE_ID || DEFAULT_VOICE_ID;
  return employee && employee !== "tom" ? process.env.GABE_VOICE_ID || tom : tom;
}

export async function synthesize(key: string, text: string, lang: "fr" | "en", voice = voiceFor("tom")): Promise<ArrayBuffer> {
  const res = await fetch(`${API}/text-to-speech/${voice}?output_format=mp3_44100_64`, {
    method: "POST",
    headers: { "xi-api-key": key, "content-type": "application/json", accept: "audio/mpeg" },
    body: JSON.stringify({
      text: text.slice(0, MAX_TTS_CHARS),
      model_id: TTS_MODEL,
      language_code: lang,
      voice_settings: { stability: 0.5, similarity_boost: 0.75 },
    }),
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`tts_http_${res.status}`);
  return res.arrayBuffer();
}

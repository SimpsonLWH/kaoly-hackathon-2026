"use client";
// Browser side of Tom's spoken voice. Mount useTomVoice() on any screen; it holds no secrets.
// Hold to talk: call start() on press, stop() on release. The turn goes to POST /api/speech/turn
// and Tom's reply plays back. Without a microphone, or if the voice provider fails, use sendText().
import { useCallback, useRef, useState } from "react";

export type VoiceState = "idle" | "recording" | "thinking" | "speaking" | "error";

export interface VoiceTurn {
  transcript: string;
  language: "fr" | "en";
  reply: string;
  ai_label: string;
  action: string;
  case_id: string | null;
  view: unknown;
  audio_error: string | null;
}

export interface UseTomVoice {
  state: VoiceState;
  turns: VoiceTurn[];
  error: string | null;
  /** False when the browser has no microphone API or the visitor denied access: show a text box instead. */
  micAvailable: boolean;
  start: () => Promise<void>;
  stop: () => void;
  sendText: (text: string, lang?: "fr" | "en") => Promise<void>;
}

function pickMime(): string {
  if (typeof MediaRecorder === "undefined") return "";
  for (const m of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"]) if (MediaRecorder.isTypeSupported(m)) return m;
  return "";
}

export function useTomVoice(opts: { onTurn?: (t: VoiceTurn) => void; speak?: boolean } = {}): UseTomVoice {
  const [state, setState] = useState<VoiceState>("idle");
  const [turns, setTurns] = useState<VoiceTurn[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [micAvailable, setMic] = useState(typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia));
  const rec = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const player = useRef<HTMLAudioElement | null>(null);
  const onTurn = opts.onTurn;
  const speak = opts.speak !== false;

  const send = useCallback(async (form: FormData) => {
    setState("thinking");
    setError(null);
    if (!speak) form.set("speak", "0");
    try {
      const res = await fetch("/api/speech/turn", { method: "POST", body: form, credentials: "same-origin" });
      const j = await res.json();
      if (!res.ok || !j.ok) throw new Error(j.error ?? `HTTP ${res.status}`);
      const turn: VoiceTurn = j;
      setTurns((t) => [...t, turn]);
      onTurn?.(turn);
      if (j.audio_base64) {
        const a = new Audio(`data:${j.audio_mime};base64,${j.audio_base64}`);
        player.current = a;
        setState("speaking");
        a.onended = () => setState("idle");
        await a.play().catch(() => setState("idle"));
      } else setState("idle");
    } catch (e) {
      setError((e as Error).message);
      setState("error");
    }
  }, [onTurn, speak]);

  const start = useCallback(async () => {
    player.current?.pause();
    if (rec.current) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = pickMime();
      const r = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      chunks.current = [];
      r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        rec.current = null;
        const type = r.mimeType || mime || "audio/webm";
        const blob = new Blob(chunks.current, { type });
        if (blob.size < 1200) return setState("idle"); // a tap, not speech
        const ext = type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "webm";
        const form = new FormData();
        form.append("audio", blob, `speech.${ext}`);
        void send(form);
      };
      rec.current = r;
      r.start();
      setState("recording");
    } catch {
      setMic(false);
      setError("Microphone not available. Type your message instead.");
      setState("error");
    }
  }, [send]);

  const stop = useCallback(() => {
    if (rec.current && rec.current.state !== "inactive") rec.current.stop();
  }, []);

  const sendText = useCallback(async (text: string, lang?: "fr" | "en") => {
    const form = new FormData();
    form.append("text", text);
    if (lang) form.append("lang", lang);
    await send(form);
  }, [send]);

  return { state, turns, error, micAvailable, start, stop, sendText };
}

// Realtime conversation (preferred). Push-to-talk above stays as the fallback path.
export { TomVoiceProvider, useTomConversation, browserLang, TOM_AI_LABEL } from "./conversation";
export type { Line, ToolEvent } from "./conversation";

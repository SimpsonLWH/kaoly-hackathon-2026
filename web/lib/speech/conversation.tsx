"use client";
// Realtime spoken conversation with Tom (ElevenLabs Agents over WebRTC). Interruptible, French or English.
// Mount <TomVoiceProvider> once, then call useTomConversation() inside it.
// Tom's tools run in this browser as fetch calls to /api/speech/tool, carrying the visitor's session cookie,
// so Tom's real pipeline answers for this visitor's own case. No secret reaches the browser.
import { useCallback, useEffect, useRef, useState, type PropsWithChildren } from "react";
import { ConversationProvider, useConversation } from "@elevenlabs/react";

export type Lang = "fr" | "en";
export interface Line { role: "user" | "agent"; text: string; ts: number }
export interface ToolEvent { name: string; result: Record<string, unknown> }

export const TOM_AI_LABEL = { fr: "Voix IA : Tom, le bureau des devis", en: "AI voice: Tom, the quote desk" } as const;
const FIRST = {
  en: "Hi, I am Tom, Brevane's AI quote desk. What has broken down?",
  fr: "Bonjour, je suis Tom, l'assistant IA des devis de Brevane. Quelle machine est en panne ?",
};

export function TomVoiceProvider({ children }: PropsWithChildren) {
  return <ConversationProvider>{children}</ConversationProvider>;
}

export function browserLang(): Lang {
  return typeof navigator !== "undefined" && navigator.language?.toLowerCase().startsWith("fr") ? "fr" : "en";
}

async function callTool(name: string, params: Record<string, unknown>, onTool?: (e: ToolEvent) => void): Promise<string> {
  try {
    const res = await fetch("/api/speech/tool", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, language: params.language }),
    });
    const j = await res.json();
    onTool?.({ name, result: j });
    return JSON.stringify(j);
  } catch {
    return JSON.stringify({ ok: false, say: "The quote system did not answer. Ask the visitor to try again." });
  }
}

export function useTomConversation(opts: { onTool?: (e: ToolEvent) => void } = {}) {
  const [lines, setLines] = useState<Line[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [lang, setLang] = useState<Lang>("en");
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const onTool = useRef(opts.onTool);
  onTool.current = opts.onTool;

  const conv = useConversation({
    clientTools: {
      start_repair_case: (p) => callTool("start_repair_case", p, onTool.current),
      get_quote_status: (p) => callTool("get_quote_status", p, onTool.current),
      accept_quote: (p) => callTool("accept_quote", p, onTool.current),
    },
    onMessage: (m) => {
      if (!m.message) return;
      setLines((l) => [...l, { role: m.source === "user" ? "user" : "agent", text: m.message, ts: Date.now() }]);
    },
    onError: (message) => setError(String(message || "voice error")),
    onDisconnect: () => {
      if (timer.current) clearInterval(timer.current);
      timer.current = null;
      setSecondsLeft(null);
    },
  });
  const { startSession, endSession, status, isSpeaking } = conv;

  const stop = useCallback(() => {
    endSession();
  }, [endSession]);

  const start = useCallback(async (language: Lang = browserLang()) => {
    setError(null);
    setLang(language);
    try {
      await navigator.mediaDevices.getUserMedia({ audio: true }).then((s) => s.getTracks().forEach((t) => t.stop()));
    } catch {
      setError("Microphone not available. Type to Tom instead.");
      return;
    }
    const res = await fetch("/api/speech/session", { method: "POST", credentials: "same-origin" }).catch(() => null);
    const j = res ? await res.json().catch(() => null) : null;
    if (!res?.ok || !j?.ok) {
      setError(j?.error ?? "Voice is unavailable. Type to Tom instead.");
      return;
    }
    setLines([]);
    startSession({
      conversationToken: j.token,
      connectionType: "webrtc",
      overrides: { agent: { language, firstMessage: FIRST[language] }, tts: { voiceId: j.voice_id } },
    });
    const endAt = Date.now() + j.max_seconds * 1000;
    setSecondsLeft(j.max_seconds);
    if (timer.current) clearInterval(timer.current);
    timer.current = setInterval(() => {
      const left = Math.max(0, Math.round((endAt - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left === 0) endSession();
    }, 1000);
  }, [startSession, endSession]);

  useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);

  return { status, isSpeaking, lines, error, lang, secondsLeft, start, stop, aiLabel: TOM_AI_LABEL[lang] };
}

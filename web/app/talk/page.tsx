"use client";
// Plain test page for Tom's voice. A later UI pass restyles it.
// Main path: realtime conversation (talk naturally, interrupt any time). Fallback: type to Tom.
import { useState } from "react";
import { TomVoiceProvider, useTomConversation, useTomVoice, type Line } from "@/lib/speech/client";

function Talk() {
  const [caseId, setCaseId] = useState<string | null>(null);
  const c = useTomConversation({ onTool: (e) => typeof e.result.case_id === "string" && setCaseId(e.result.case_id) });
  const fallback = useTomVoice({ speak: false, onTurn: (t) => t.case_id && setCaseId(t.case_id) });
  const [text, setText] = useState("");
  const [lang, setLang] = useState<"fr" | "en">("en");
  const live = c.status === "connected" || c.status === "connecting";
  const lines: Line[] = c.lines;
  return (
    <main style={{ maxWidth: 640, margin: "0 auto", padding: 16, fontFamily: "system-ui, sans-serif" }}>
      <h1>Talk to Tom</h1>
      <p>Tom is an AI quote desk. Speak French or English, and interrupt him any time. Try: &quot;My bakery freezer died&quot; or &quot;Le congélateur de ma boulangerie est en panne&quot;. Conversations stop after 3 minutes.</p>
      <p>
        <label><input type="radio" checked={lang === "en"} onChange={() => setLang("en")} disabled={live} /> English</label>{" "}
        <label><input type="radio" checked={lang === "fr"} onChange={() => setLang("fr")} disabled={live} /> Français</label>
      </p>
      <button
        type="button"
        onClick={() => (live ? c.stop() : void c.start(lang))}
        style={{ width: "100%", padding: "48px 16px", fontSize: 24 }}
      >
        {c.status === "connecting" ? "Connecting..." : live ? (c.isSpeaking ? "Tom is speaking (talk to interrupt) - Stop" : "Listening - Stop") : "Start conversation"}
      </button>
      {live && c.secondsLeft !== null && <p>{c.aiLabel}. {c.secondsLeft}s left.</p>}
      {c.error && <p role="alert">{c.error}</p>}
      <ol>
        {lines.map((l, i) => (
          <li key={i}><b>{l.role === "user" ? "You" : `Tom (${c.aiLabel})`}:</b> {l.text}</li>
        ))}
      </ol>

      <h2>Type to Tom</h2>
      <form
        onSubmit={(e) => { e.preventDefault(); if (text.trim()) { void fallback.sendText(text, lang); setText(""); } }}
        style={{ display: "flex", gap: 8 }}
      >
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="My bakery freezer died" style={{ flex: 1, padding: 8 }} />
        <button type="submit" disabled={fallback.state === "thinking"}>Send</button>
      </form>
      {fallback.error && <p role="alert">{fallback.error}</p>}
      <ol>
        {fallback.turns.map((t, i) => (
          <li key={i}><div><b>You:</b> {t.transcript}</div><div><b>Tom</b> <small>({t.ai_label})</small>: {t.reply}</div></li>
        ))}
      </ol>
      {caseId && <p><a href={`/case/${caseId}`}>Open your case</a></p>}
    </main>
  );
}

export default function TalkPage() {
  return (
    <TomVoiceProvider>
      <Talk />
    </TomVoiceProvider>
  );
}

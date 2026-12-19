"use client";
// Plain test page for Tom's spoken voice. A later UI pass restyles it.
import { useState } from "react";
import { useTomVoice } from "@/lib/speech/client";

export default function TalkPage() {
  const v = useTomVoice();
  const [text, setText] = useState("");
  const label = { idle: "Hold to talk", recording: "Listening... release to send", thinking: "Tom is working...", speaking: "Tom is speaking", error: "Hold to talk" }[v.state];
  return (
    <main style={{ maxWidth: 640, margin: "0 auto", padding: 16, fontFamily: "system-ui, sans-serif" }}>
      <h1>Talk to Tom</h1>
      <p>Tom is an AI quote desk. Speak French or English. Try: &quot;My bakery freezer died&quot; or &quot;Le congélateur de ma boulangerie est en panne&quot;.</p>
      <button
        type="button"
        disabled={!v.micAvailable || v.state === "thinking"}
        onPointerDown={(e) => { e.preventDefault(); void v.start(); }}
        onPointerUp={v.stop}
        onPointerLeave={v.stop}
        onPointerCancel={v.stop}
        onContextMenu={(e) => e.preventDefault()}
        style={{ width: "100%", padding: "48px 16px", fontSize: 24, touchAction: "none", userSelect: "none" }}
      >
        {v.micAvailable ? label : "Microphone not available"}
      </button>
      <form
        onSubmit={(e) => { e.preventDefault(); if (text.trim()) { void v.sendText(text); setText(""); } }}
        style={{ display: "flex", gap: 8, marginTop: 12 }}
      >
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Or type to Tom" style={{ flex: 1, padding: 8 }} />
        <button type="submit" disabled={v.state === "thinking"}>Send</button>
      </form>
      {v.error && <p role="alert">{v.error}</p>}
      <ol>
        {v.turns.map((t, i) => (
          <li key={i} style={{ marginTop: 12 }}>
            <div><b>You:</b> {t.transcript || "(nothing heard)"}</div>
            <div><b>Tom</b> <small>({t.ai_label})</small>: {t.reply}</div>
            {t.audio_error && <small>Voice off: {t.audio_error}. Text reply shown.</small>}
            {t.case_id && <div><a href={`/case/${t.case_id}`}>Open case</a></div>}
          </li>
        ))}
      </ol>
    </main>
  );
}

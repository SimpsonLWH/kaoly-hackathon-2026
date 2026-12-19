import { useAction, useQuery } from "./backend/react";
import { useEffect, useRef, useState } from "react";
import { api } from "./backend/api";

// Dictation in the composer through our hosted speech to text (parity row r281; convex/dictation.ts). The browser records a short clip while
// the button is on; when it is switched off the clip goes to the server, comes back as words, and they go into the draft. Nothing is
// sent as a message until the person sends it, and the clip is not kept. Hidden where the browser cannot record.

/** The longest recording, in milliseconds: it stops itself there so the clip stays under the server's size cap. */
export const MAX_RECORD_MS = 90_000;

/** The best clip type this browser records, or null when it cannot record at all. */
export function clipType(): string | null {
  if (typeof window === "undefined" || typeof MediaRecorder === "undefined") return null;
  for (const t of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"])
    if (MediaRecorder.isTypeSupported(t)) return t;
  return "";
}

/** A clip as base64 text, the form the server action takes. */
export async function base64Of(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

// The draft with dictated words added: one space between, first letter capitalised at a sentence start.
export function mergeDictation(draft: string, words: string): string {
  const said = words.trim();
  if (!said) return draft;
  const base = draft.replace(/\s+$/, "");
  const starts = !base || /[.!?]$/.test(base);
  const piece = starts ? said.charAt(0).toUpperCase() + said.slice(1) : said;
  return base ? `${base} ${piece}` : piece;
}

const MIC = (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    aria-hidden="true"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
  </svg>
);

type Props = { text: string; onText: (t: string) => void; onProblem: (p: string) => void };

export function DictateButton(props: Props) {
  const type = clipType();
  // Hidden until the server says dictation is on for this person, and where the browser cannot record.
  return type === null ? null : <Gated {...props} type={type} />;
}

function Gated(props: Props & { type: string }) {
  const available = useQuery(api.dictation.available);
  return available === true ? <Recorder {...props} /> : null;
}

function Recorder(props: Props & { type: string }) {
  const [state, setState] = useState<"idle" | "recording" | "working">("idle");
  const rec = useRef<MediaRecorder | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const transcribe = useAction(api.dictation.transcribeClip);
  const type = props.type;
  const draft = useRef(props.text);
  draft.current = props.text;

  // Set once the button has left the page: a microphone grant or a transcription that lands after that does nothing.
  const gone = useRef(false);

  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      window.clearTimeout(timer.current);
      if (rec.current?.state === "recording") {
        rec.current.onstop = null;
        rec.current.stop();
        for (const t of rec.current.stream.getTracks()) t.stop();
      }
    };
  }, []);
  async function finish(chunks: Blob[], mime: string) {
    setState("working");
    try {
      const { text, off, limited } = await transcribe({
        audio: await base64Of(new Blob(chunks, { type: mime })),
        mime,
        language: navigator.language?.slice(0, 2).toLowerCase(),
      });
      if (gone.current) return;
      if (text) props.onText(mergeDictation(draft.current, text));
      else if (limited) props.onProblem("That's a lot of dictation for now. Try again in a minute.");
      else if (off) props.onProblem("Dictation isn't switched on for you yet.");
      else props.onProblem("Nothing was heard. Try again.");
    } catch {
      if (!gone.current) props.onProblem("Dictation stopped. Try again.");
    }
    if (!gone.current) setState("idle");
  }

  async function toggle() {
    if (state === "working") return;
    if (state === "recording") {
      window.clearTimeout(timer.current);
      rec.current?.stop();
      return;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      props.onProblem("Allow the microphone for this site to dictate.");
      return;
    }
    if (gone.current) {
      for (const t of stream.getTracks()) t.stop();
      return;
    }
    const r = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    const chunks: Blob[] = [];
    r.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    r.onstop = () => {
      for (const t of stream.getTracks()) t.stop();
      rec.current = null;
      void finish(chunks, r.mimeType || type || "audio/webm");
    };
    rec.current = r;
    r.start();
    setState("recording");
    timer.current = window.setTimeout(() => r.state === "recording" && r.stop(), MAX_RECORD_MS);
  }

  return (
    <button
      type="button"
      className={`attach dictate${state === "recording" ? " on" : ""}`}
      aria-label={state === "recording" ? "Stop dictating" : "Dictate"}
      aria-pressed={state === "recording"}
      aria-busy={state === "working"}
      title={state === "recording" ? "Stop dictating" : state === "working" ? "Writing it out" : "Dictate"}
      onClick={() => void toggle()}
    >
      {MIC}
    </button>
  );
}

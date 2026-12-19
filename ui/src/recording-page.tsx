import { useEffect, useRef, useState } from "react";
import { contentApi } from "./content-api";
import { formatDuration, recordingStateLabel } from "./content-helpers";
import type { Recording } from "./content-types";
import { askConfirm } from "./dialogs";
import { downloadBlob } from "./download";
import { orLeave } from "./gone";
import { errorText } from "./library";
import { Prose } from "./markdown";
import { go } from "./router";

// A recording: capture in the browser (microphone through MediaRecorder, live words through the
// browser's speech recognition where it exists), then notes when it's finished. The server keeps
// the transcript text and writes the summary, actions and a notes doc. The audio stays on this
// computer as a download; it isn't uploaded.

interface SpeechLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult:
    | ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void)
    | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

function speechCtor(): (new () => SpeechLike) | null {
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechLike;
    webkitSpeechRecognition?: new () => SpeechLike;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function RecordingPage({ id }: { id: string }) {
  const [rec, setRec] = useState<Recording | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [live, setLive] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [typed, setTyped] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  const [hasAudio, setHasAudio] = useState(false);
  const [busy, setBusy] = useState(false);
  const transcriptRef = useRef("");
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const stream = useRef<MediaStream | null>(null);
  const speech = useRef<SpeechLike | null>(null);
  const startedAt = useRef(0);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);
  const saver = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    orLeave(contentApi.recording(id), "recording")
      .then((r) => {
        setRec(r);
        transcriptRef.current = r.transcript;
        setTranscript(r.transcript);
      })
      .catch((err: unknown) => setProblem(errorText(err)));
    return () => stopAll(false);
    // Only on open: stopAll reads refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const stopAll = (keepAudio: boolean) => {
    if (tick.current) clearInterval(tick.current);
    if (saver.current) clearInterval(saver.current);
    tick.current = null;
    saver.current = null;
    speech.current?.stop();
    speech.current = null;
    if (recorder.current && recorder.current.state !== "inactive") recorder.current.stop();
    stream.current?.getTracks().forEach((t) => {
      t.stop();
    });
    stream.current = null;
    setRunning(false);
    if (keepAudio && chunks.current.length) setHasAudio(true);
  };

  const saveNow = async () => {
    const elapsed = Math.round((Date.now() - startedAt.current) / 1000);
    try {
      await contentApi.saveTranscript(id, transcriptRef.current, elapsed);
    } catch {
      /* the next save tries again */
    }
  };

  const start = async () => {
    setProblem(null);
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: true });
      chunks.current = [];
      if (typeof MediaRecorder !== "undefined") {
        recorder.current = new MediaRecorder(stream.current);
        recorder.current.ondataavailable = (e) => {
          if (e.data.size) chunks.current.push(e.data);
        };
        recorder.current.start(5_000);
      }
    } catch {
      setProblem("Pemblo can't use the microphone here. Check the browser's permission, then try again.");
      return;
    }
    const Ctor = speechCtor();
    if (Ctor) {
      const sr = new Ctor();
      sr.continuous = true;
      sr.interimResults = false;
      sr.lang = navigator.language || "en-US";
      sr.onresult = (e) => {
        let add = "";
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const r = e.results[i];
          if (!r) continue;
          if (r.isFinal) add += `${r[0].transcript.trim()} `;
        }
        if (add) {
          transcriptRef.current = `${transcriptRef.current}${add}`;
          setTranscript(transcriptRef.current);
        }
      };
      // The browser stops listening after a pause; start again while the recording runs.
      sr.onend = () => {
        if (speech.current === sr) sr.start();
      };
      sr.onerror = () => {};
      speech.current = sr;
      sr.start();
      setLive(true);
    }
    startedAt.current = Date.now();
    setSeconds(0);
    setRunning(true);
    tick.current = setInterval(() => setSeconds(Math.round((Date.now() - startedAt.current) / 1000)), 1_000);
    saver.current = setInterval(() => void saveNow(), 15_000);
    setRec((r) => (r ? { ...r, status: "recording" } : r));
  };

  const finish = async () => {
    setBusy(true);
    const elapsed = Math.round((Date.now() - startedAt.current) / 1000);
    const all = `${transcriptRef.current}${typed.trim() ? `\n${typed.trim()}` : ""}`;
    stopAll(true);
    setLive(false);
    try {
      setRec(await contentApi.finishRecording(id, all.trim(), elapsed));
      setTranscript(all.trim());
      transcriptRef.current = all.trim();
      setTyped("");
    } catch (err) {
      setProblem(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const recording = rec?.status === "recording" && rec.mine;
  const remove = async () => {
    if (
      !(await askConfirm({
        title: "Delete this recording?",
        body: "This can't be undone.",
        confirmLabel: "Delete",
        danger: true,
      }))
    )
      return;
    try {
      await contentApi.deleteRecording(id);
      go({ name: "content", section: "recordings" });
    } catch (err) {
      setProblem(errorText(err));
    }
  };

  if (!rec)
    return (
      <main className="page content-page">
        {problem ? (
          <p className="problem" role="alert">
            {problem}
          </p>
        ) : (
          <p className="empty">Loading…</p>
        )}
      </main>
    );

  return (
    <main className="page content-page recording-page">
      <header className="page-header content-head">
        <h1>{rec.title}</h1>
        <span className="content-status">
          {recordingStateLabel(rec.status)}
          {rec.durationSec ? ` · ${formatDuration(rec.durationSec)}` : ""}
        </span>
      </header>
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}

      {recording && (
        <section className="content-section" aria-label="Capture">
          {!running ? (
            <button type="button" className="button button-primary" onClick={() => void start()}>
              Start recording
            </button>
          ) : (
            <>
              <p className="recording-clock" aria-live="off">
                {formatDuration(seconds)}
              </p>
              <button type="button" className="button button-primary" onClick={() => void finish()} disabled={busy}>
                Stop and write notes
              </button>
            </>
          )}
          {!live && (
            <p className="lead">
              Live text isn&apos;t available in this browser. Type notes below and they&apos;re kept with the recording.
            </p>
          )}
          {live && <p className="lead">Words appear here as you talk. Stay on this page while it records.</p>}
          <label className="content-label">
            Notes you type
            <textarea value={typed} onChange={(e) => setTyped(e.target.value)} rows={3} />
          </label>
        </section>
      )}

      {rec.status !== "recording" && rec.status !== "transcribing" && rec.summary && (
        <section className="content-section" aria-label="Summary">
          <h2 className="wiki-list-heading">Summary</h2>
          <Prose text={rec.summary} />
        </section>
      )}
      {rec.actions.length > 0 && (
        <section className="content-section" aria-label="Action items">
          <h2 className="wiki-list-heading">Action items</h2>
          <ul>
            {rec.actions.map((a, i) => (
              <li key={`${i}-${a}`}>{a}</li>
            ))}
          </ul>
        </section>
      )}
      {rec.status === "failed" && (
        <p className="problem" role="alert">
          {rec.error}
        </p>
      )}
      {rec.notesDocId && (
        <p>
          <button
            type="button"
            className="text-action"
            onClick={() => go({ name: "content", section: "docs", id: rec.notesDocId ?? "" })}
          >
            Open the notes doc
          </button>
        </p>
      )}

      <section className="content-section" aria-label="Transcript">
        <h2 className="wiki-list-heading">Transcript</h2>
        {transcript ? <p className="content-transcript">{transcript}</p> : <p className="empty">No words yet.</p>}
      </section>

      <section className="content-section content-tools" aria-label="More">
        {hasAudio && (
          <button
            type="button"
            className="button button-secondary"
            onClick={() => downloadBlob(new Blob(chunks.current, { type: "audio/webm" }), `${rec.title}.webm`)}
          >
            Save audio to this computer
          </button>
        )}
        {rec.mine && rec.status !== "recording" && (
          <button type="button" className="button button-secondary" onClick={() => void remove()}>
            Delete
          </button>
        )}
      </section>
    </main>
  );
}

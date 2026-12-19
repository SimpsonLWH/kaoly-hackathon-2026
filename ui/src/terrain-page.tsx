import { useEffect, useRef, useState } from "react";
import { StillFace } from "./agent-face";
import { rememberCase } from "./backend/live";
import { rememberWords } from "./backend/live-threads";
import { go } from "./router";
import { Section } from "./shell";
import { Button } from "./ui";
import { readQuote, resultLine, type QuoteLine } from "./terrain-model";
import "./team-page.css";
import "./employee-page.css";
import "./terrain.css";

// The technician's page, phone first and in French: say what you see (or type it), add a photo if you want,
// and Tom drafts the quote through the same path as the chat. The photo stays in this browser.

type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
};

function recognitionCtor(): (new () => Recognition) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

interface Done {
  caseId: string;
  line: string;
  inStock: boolean;
}

/** True when the parts data shows this part on the shelf at Gennevilliers. */
async function inGennevilliers(ref: string | null): Promise<boolean> {
  if (!ref) return false;
  try {
    const r = await fetch("/api/parts", { credentials: "include" });
    if (!r.ok) return false;
    const d = (await r.json()) as { matches?: { part_ref?: string; agence?: string; status?: string }[] };
    return (d.matches ?? []).some((m) => m.part_ref === ref && m.agence === "Gennevilliers" && m.status === "in_branch_stock");
  } catch {
    return false;
  }
}

export function TerrainPage() {
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const rec = useRef<Recognition | null>(null);
  const canSpeak = recognitionCtor() !== null;

  useEffect(() => () => rec.current?.stop(), []);
  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo);
  }, [photo]);

  function toggleMic() {
    if (listening) {
      rec.current?.stop();
      return;
    }
    const Ctor = recognitionCtor();
    if (!Ctor) return;
    const r = new Ctor();
    r.lang = "fr-FR";
    r.interimResults = true;
    r.continuous = false;
    const before = text.trim();
    r.onresult = (e) => {
      let said = "";
      for (let i = 0; i < e.results.length; i++) said += e.results[i]![0]!.transcript;
      setText(before ? `${before} ${said.trim()}` : said.trim());
    };
    r.onend = () => setListening(false);
    r.onerror = () => {
      setListening(false);
      setProblem("Le micro ne répond pas. Écrivez votre note dans la case.");
    };
    rec.current = r;
    setProblem(null);
    setListening(true);
    r.start();
  }

  async function send() {
    const note = text.trim();
    if (!note || busy) return;
    rec.current?.stop();
    setBusy(true);
    setProblem(null);
    try {
      const request_id = `terrain_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      const res = await fetch("/api/bakery", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ text: note, request_id }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.case_id || !json.view?.quote) throw new Error("failed");
      const caseId = String(json.case_id);
      rememberWords(caseId, note);
      rememberCase(caseId);
      const r = readQuote(json.view.quote as { value_cents: number; lines: QuoteLine[] });
      setDone({ caseId, line: resultLine(r), inStock: await inGennevilliers(r.partRef) });
    } catch {
      setProblem("Tom n'a pas pu créer le devis. Réessayez dans un instant.");
    } finally {
      setBusy(false);
    }
  }

  function again() {
    setDone(null);
    setText("");
    setPhoto(null);
  }

  return (
    <Section title="Terrain" bare>
      <div className="team-page terrain-page" lang="fr">
        <header className="emp-head terrain-head">
          <span className="terrain-face">
            <StillFace face="tom" size={64} />
          </span>
          <div className="emp-head-text">
            <p className="emp-role">Tom · Devis de réparation</p>
            <h1 className="team-page-title emp-name">Bonjour. Dites ce que vous voyez.</h1>
          </div>
        </header>

        {done ? (
          <section className="terrain-result" aria-live="polite">
            {photo && <img className="terrain-thumb" src={photo} alt="Votre photo" />}
            <p className="terrain-result-line">{done.line}</p>
            <p className="terrain-result-sub">Le bureau le valide en un clic.</p>
            {done.inStock && <span className="team-feed-chip terrain-stock">Pièce en stock à Gennevilliers</span>}
            {photo && <p className="terrain-result-sub">La photo reste sur ce téléphone.</p>}
            <div className="terrain-actions">
              <Button kind="primary" className="terrain-big" onClick={() => go({ name: "job", id: done.caseId })}>
                Voir le dossier
              </Button>
              <Button kind="secondary" className="terrain-big" onClick={again}>
                Nouvelle note
              </Button>
            </div>
          </section>
        ) : (
          <>
            {canSpeak && (
              <div className="terrain-mic-wrap">
                <button
                  type="button"
                  className="terrain-mic"
                  data-on={listening ? "1" : undefined}
                  aria-pressed={listening}
                  onClick={toggleMic}
                  disabled={busy}
                >
                  <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                    <path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3" />
                  </svg>
                </button>
                <span className="terrain-mic-label">{listening ? "J'écoute… Appuyez pour arrêter" : "Appuyer pour parler"}</span>
              </div>
            )}

            <label className="terrain-note">
              <span className="terrain-note-label">{canSpeak ? "Ou écrivez ici…" : "Écrivez ici ce que vous voyez"}</span>
              <textarea
                rows={4}
                value={text}
                placeholder="Ou écrivez ici…"
                onChange={(e) => setText(e.target.value)}
                disabled={busy}
              />
            </label>

            <div className="terrain-photo-row">
              <label className="button button-secondary terrain-big terrain-photo">
                {photo ? "Changer la photo" : "Ajouter une photo"}
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setPhoto(URL.createObjectURL(f));
                  }}
                />
              </label>
              {photo && <img className="terrain-thumb" src={photo} alt="Votre photo" />}
            </div>

            {problem && (
              <p className="problem" role="alert">
                {problem}
              </p>
            )}

            <Button kind="primary" className="terrain-big terrain-send" disabled={busy || !text.trim()} onClick={() => void send()}>
              {busy ? "Tom prépare le devis…" : "Envoyer à Tom"}
            </Button>
          </>
        )}
      </div>
    </Section>
  );
}

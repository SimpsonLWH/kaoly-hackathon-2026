import { ConversationProvider, useConversation } from "@elevenlabs/react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { mascotUrl } from "./agent-accent";
import { AgentFace } from "./agent-face";
import { useAgentLook } from "./agent-look";
import { setListening, setTalking, track } from "./agent-mood";
import { rememberCase } from "./backend/live";
import "./dialogs.css";
import "./chip-set.css";
import "./voice-call.css";
import { useFocusTrap } from "./focus-trap";
import { TIcon } from "./glyphs";
import { FADE, usePop } from "./motion";
import { go } from "./router";

// A spoken call with Tom in a dialog over the app (ElevenLabs Agents over WebRTC, as web/lib/speech/conversation.tsx).
// openCall() opens it from anywhere; closing the dialog ends the call. Tom's tools run here as fetch calls to
// /api/speech/tool with the visitor's cookie. Without a microphone, or when the provider fails, the person types
// instead and the turn goes to POST /api/speech/turn.

type Lang = "fr" | "en";
type Line = { role: "user" | "agent"; text: string; id: number };
type Activity = { id: number; text: string; caseId: string | null };
type ToolResult = {
  ok?: boolean;
  case_id?: string | null;
  case_code?: string | null;
  quote_state?: string | null;
  total_eur_excl_vat?: number | null;
};

const FIRST: Record<Lang, string> = {
  en: "Hi, I am Tom, Brevane's AI quote desk. What has broken down?",
  fr: "Bonjour, je suis Tom, l'assistant IA des devis de Brevane. Quelle machine est en panne ?",
};
const TOOL_BUSY: Record<string, Record<Lang, string>> = {
  start_repair_case: { en: "Opening your case…", fr: "Ouverture du dossier…" },
  get_quote_status: { en: "Checking your quote…", fr: "Vérification du devis…" },
  accept_quote: { en: "Accepting the quote…", fr: "Acceptation du devis…" },
};

let open = false;
const listeners = new Set<() => void>();
function setOpen(v: boolean) {
  open = v;
  for (const l of listeners) l();
}
/** Opens the call dialog with Tom over the current page. */
export function openCall(): void {
  setOpen(true);
}

let nextId = 1;
const euro = (n: number) => `€${n.toFixed(2)}`;

function activityText(name: string, r: ToolResult): string {
  const code = r.case_code ?? r.case_id ?? "";
  if (r.ok === false) return name === "accept_quote" ? "Quote not accepted yet" : "Tom could not reach the case";
  if (name === "accept_quote") return `Quote accepted${code ? ` · ${code}` : ""}`;
  if (r.total_eur_excl_vat != null && r.quote_state && r.quote_state !== "new" && r.quote_state !== "triaging")
    return `Quote ready: ${euro(r.total_eur_excl_vat)}`;
  if (name === "start_repair_case") return `Opened case ${code}`.trim();
  return `Quote status: ${r.quote_state ?? "unknown"}${code ? ` · ${code}` : ""}`;
}

function browserLang(): Lang {
  return navigator.language?.toLowerCase().startsWith("fr") ? "fr" : "en";
}

function useCallOpen() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => open,
    () => false,
  );
}

/** Mounted once in App: the call dialog, shown while openCall() holds it open. */
export function VoiceCallHost() {
  const isOpen = useCallOpen();
  useEffect(() => {
    // /talk and ?call=tom land here with the dialog open.
    const q = new URLSearchParams(location.search);
    if (q.get("call") === "tom") {
      q.delete("call");
      const rest = q.toString();
      history.replaceState(history.state, "", location.pathname + (rest ? `?${rest}` : "") + location.hash);
      setOpen(true);
    }
  }, []);
  return (
    <AnimatePresence>
      {isOpen && (
        <ConversationProvider key="call">
          <CallDialog onClose={() => setOpen(false)} />
        </ConversationProvider>
      )}
    </AnimatePresence>
  );
}

function CallDialog({ onClose }: { onClose: () => void }) {
  useFocusTrap();
  const pop = usePop("center");
  const look = useAgentLook();
  const [lang, setLang] = useState<Lang>(browserLang);
  const [lines, setLines] = useState<Line[]>([]);
  const [acts, setActs] = useState<Activity[]>([]);
  const [busyTool, setBusyTool] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const startedAt = useRef<number | null>(null);
  const maxSeconds = useRef(180);
  const langRef = useRef(lang);
  langRef.current = lang;
  const scroller = useRef<HTMLDivElement>(null);

  const onTool = useCallback(async (name: string, params: Record<string, unknown>): Promise<string> => {
    setBusyTool(name);
    try {
      const res = await track(
        "tom",
        fetch("/api/speech/tool", {
          method: "POST",
          credentials: "same-origin",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ name, language: params.language ?? langRef.current }),
        }),
      );
      const j = (await res.json()) as ToolResult;
      if (j.case_id) rememberCase(j.case_id);
      setActs((a) => [...a, { id: nextId++, text: activityText(name, j), caseId: j.case_id ?? null }]);
      return JSON.stringify(j);
    } catch {
      return JSON.stringify({ ok: false, say: "The quote system did not answer. Ask the visitor to try again." });
    } finally {
      setBusyTool(null);
    }
  }, []);

  const conv = useConversation({
    clientTools: {
      start_repair_case: (p) => onTool("start_repair_case", p),
      get_quote_status: (p) => onTool("get_quote_status", p),
      accept_quote: (p) => onTool("accept_quote", p),
    },
    onMessage: (m) => {
      if (!m.message) return;
      setLines((l) => [...l, { role: m.source === "user" ? "user" : "agent", text: m.message, id: nextId++ }]);
    },
    onError: () => {
      setError("Tom's voice line had a problem.");
      setTyping(true);
    },
  });
  const { status, isSpeaking, isMuted, setMuted, startSession, endSession } = conv;
  const live = status === "connected";
  const connecting = status === "connecting";

  // The face follows the call: talking while Tom speaks, listening while the line is open to the person.
  useEffect(() => {
    setTalking("tom", live && isSpeaking);
    setListening("tom", live && !isSpeaking && !isMuted);
  }, [live, isSpeaking, isMuted]);
  useEffect(
    () => () => {
      setTalking("tom", false);
      setListening("tom", false);
    },
    [],
  );

  // Closing the dialog (unmount) ends the call.
  const endRef = useRef(endSession);
  endRef.current = endSession;
  useEffect(() => () => void Promise.resolve(endRef.current()).catch(() => {}), []);

  useEffect(() => {
    if (!live) return;
    startedAt.current = Date.now();
    setElapsed(0);
    const t = setInterval(() => {
      const s = Math.round((Date.now() - (startedAt.current ?? Date.now())) / 1000);
      setElapsed(s);
      if (s >= maxSeconds.current) void endRef.current();
    }, 1000);
    return () => clearInterval(t);
  }, [live]);

  useEffect(() => {
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: calm ? "auto" : "smooth" });
  }, [lines.length, acts.length]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);

  const start = async () => {
    setError(null);
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      s.getTracks().forEach((t) => t.stop());
    } catch {
      setError("Tom can't hear you: the microphone is blocked. Type to him instead.");
      setTyping(true);
      return;
    }
    const res = await fetch("/api/speech/session", { method: "POST", credentials: "same-origin" }).catch(() => null);
    const j = res ? await res.json().catch(() => null) : null;
    if (!res?.ok || !j?.ok) {
      setError("Tom's voice line is busy right now. Type to him instead.");
      setTyping(true);
      return;
    }
    maxSeconds.current = Number(j.max_seconds) || 180;
    setLines([]);
    try {
      await startSession({
        conversationToken: j.token,
        connectionType: "webrtc",
        overrides: { agent: { language: lang, firstMessage: FIRST[lang] }, tts: { voiceId: j.voice_id } },
      });
    } catch {
      setError("Tom's voice line did not connect. Type to him instead.");
      setTyping(true);
    }
  };

  const sendTyped = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    setDraft("");
    setSending(true);
    setLines((l) => [...l, { role: "user", text, id: nextId++ }]);
    try {
      const form = new FormData();
      form.append("text", text);
      form.append("lang", lang);
      form.append("speak", "0");
      const res = await track("tom", fetch("/api/speech/turn", { method: "POST", body: form, credentials: "same-origin" }));
      const j = await res.json();
      if (!res.ok || !j.ok) throw new Error();
      setLines((l) => [...l, { role: "agent", text: String(j.reply ?? ""), id: nextId++ }]);
      if (j.case_id) {
        rememberCase(j.case_id);
        const v = j.view as { meta?: { case_code?: string }; quote?: { state?: string; value_cents?: number; lines?: unknown[] } } | null;
        const r: ToolResult = {
          ok: true,
          case_id: j.case_id,
          case_code: v?.meta?.case_code ?? null,
          quote_state: v?.quote?.state ?? null,
          total_eur_excl_vat: v?.quote?.lines?.length ? (v.quote.value_cents ?? 0) / 100 : null,
        };
        setActs((a) => [...a, { id: nextId++, text: activityText("start_repair_case", r), caseId: j.case_id }]);
      }
    } catch {
      setLines((l) => [...l, { role: "agent", text: "Sorry, I did not get that. Please try again.", id: nextId++ }]);
    } finally {
      setSending(false);
    }
  };

  const fr = lang === "fr";
  const statusLine = busyTool
    ? TOOL_BUSY[busyTool]?.[lang] ?? (fr ? "Tom travaille…" : "Tom is working…")
    : connecting
      ? fr ? "Connexion…" : "Connecting…"
      : live
        ? isSpeaking
          ? fr ? "Tom parle" : "Tom is talking"
          : isMuted
            ? fr ? "Micro coupé" : "Microphone muted"
            : fr ? "À l'écoute…" : "Listening…"
        : typing
          ? sending ? (fr ? "Tom écrit…" : "Tom is typing…") : fr ? "Écrivez à Tom" : "Type to Tom"
          : fr ? "Prêt à appeler" : "Ready to call";
  const mm = `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, "0")}`;

  return (
    <motion.div className="app-scrim" onClick={onClose} {...FADE}>
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="Call with Tom"
        className="app-dialog voice-call"
        onClick={(e) => e.stopPropagation()}
        {...pop}
      >
        <button type="button" className="app-toast-close voice-call-x" aria-label="Close and end call" onClick={onClose}>
          <TIcon name="close" size={16} />
        </button>
        <div className="voice-call-face">
          <AgentFace
            face="tom"
            size={180}
            label="Tom"
            fallback={<img src={mascotUrl(look.slug)} alt="" width={140} height={140} />}
          />
        </div>
        <div className="voice-call-head">
          <h2 className="app-dialog-title">Tom · Quote desk</h2>
          <p className="app-dialog-body voice-call-status" role="status" aria-live="polite">
            {statusLine}
            {live && <span className="voice-call-timer"> · {mm}</span>}
          </p>
        </div>

        {error && (
          <p className="app-dialog-body voice-call-error" role="alert">
            {error}
          </p>
        )}

        <div className="voice-call-transcript" ref={scroller} aria-label="Transcript" aria-live="polite">
          {lines.length === 0 ? (
            <p className="voice-call-empty">
              {fr
                ? "Parlez français ou anglais. Essayez : « Le congélateur de ma boulangerie est en panne »."
                : "Speak French or English. Try: “My bakery freezer died.”"}
            </p>
          ) : (
            lines.map((l) => (
              <p key={l.id} className={`voice-call-line ${l.role}`}>
                {l.text}
              </p>
            ))
          )}
        </div>

        {acts.length > 0 && (
          <div className="chip-set voice-call-acts">
            {acts.map((a) =>
              a.caseId ? (
                <button
                  key={a.id}
                  type="button"
                  className="chip-toggle"
                  onClick={() => {
                    onClose();
                    go({ name: "job", id: a.caseId! });
                  }}
                >
                  {a.text} →
                </button>
              ) : (
                <span key={a.id} className="chip-toggle">
                  {a.text}
                </span>
              ),
            )}
          </div>
        )}

        {typing && !live && (
          <form
            className="app-dialog-field voice-call-type"
            onSubmit={(e) => {
              e.preventDefault();
              void sendTyped();
            }}
          >
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={fr ? "Mon congélateur est en panne" : "My bakery freezer died"}
              aria-label="Type to Tom"
              maxLength={500}
              autoFocus
            />
            <button type="submit" className="app-dialog-confirm" disabled={!draft.trim() || sending}>
              {fr ? "Envoyer" : "Send"}
            </button>
          </form>
        )}

        <div className="app-dialog-actions voice-call-actions">
          {!live && !connecting ? (
            <>
              <div className="chip-set" role="group" aria-label="Language">
                {(["en", "fr"] as const).map((l) => (
                  <button
                    key={l}
                    type="button"
                    className={`chip-toggle${lang === l ? " on" : ""}`}
                    aria-pressed={lang === l}
                    onClick={() => setLang(l)}
                  >
                    {l.toUpperCase()}
                  </button>
                ))}
              </div>
              <span className="voice-call-spacer" />
              {!typing && (
                <button type="button" className="app-dialog-cancel" onClick={() => setTyping(true)}>
                  {fr ? "Écrire" : "Type instead"}
                </button>
              )}
              <button type="button" className="app-dialog-confirm" onClick={() => void start()}>
                {typing ? (fr ? "Réessayer la voix" : "Try voice again") : fr ? "Appeler Tom" : "Start call"}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="app-dialog-cancel"
                aria-pressed={isMuted}
                disabled={!live}
                onClick={() => setMuted(!isMuted)}
              >
                <TIcon name={isMuted ? "mute" : "mic"} size={16} /> {isMuted ? (fr ? "Réactiver" : "Unmute") : fr ? "Couper le micro" : "Mute"}
              </button>
              <span className="voice-call-spacer" />
              <button type="button" className="app-dialog-confirm danger" onClick={onClose}>
                {fr ? "Raccrocher" : "End call"}
              </button>
            </>
          )}
        </div>
        <p className="voice-call-note">{fr ? "Voix IA : Tom, le bureau des devis. Démo : rien n'est envoyé ni facturé." : "AI voice: Tom, the quote desk. Demo: nothing is sent or charged."}</p>
      </motion.div>
    </motion.div>
  );
}

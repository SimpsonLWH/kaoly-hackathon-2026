import { ConversationProvider, useConversation } from "@elevenlabs/react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AgentFace } from "./agent-face";
import { setListening, setTalking, track, type FaceKey } from "./agent-mood";
import { rememberCase } from "./backend/live";
import { routeRequest } from "./backend/live-threads";
import "./dialogs.css";
import "./chip-set.css";
import "./voice-call.css";
import { useFocusTrap } from "./focus-trap";
import { TIcon } from "./glyphs";
import { FADE, usePop } from "./motion";
import { go } from "./router";

// A spoken call with the AI team in a dialog over the app (ElevenLabs Agents over WebRTC). It is the voice version of
// the home composer: whichever AI employee handles the request answers, and the face and name switch to that employee.
// openCall() opens it from anywhere; closing the dialog ends the call. The agent's tools run here as fetch calls to
// /api/speech/tool with the visitor's cookie. Without a microphone, or when the provider fails, the person types
// instead and the turn goes to POST /api/speech/turn with the home composer's routing pick.

type Lang = "fr" | "en";
type CardTarget = "approvals" | "quote" | "billing" | "dispatch" | "parts" | "wiki";
type Card = {
  title: string;
  rows: { label: string; amount?: string; date?: string }[];
  note?: string;
  action?: { label: string; target: CardTarget; id?: string };
};
type Line = { role: "user" | "agent"; text: string; id: number; who?: string; face?: FaceKey; card?: Card | null };
type Activity = { id: number; text: string; caseId: string | null };
type ToolResult = {
  ok?: boolean;
  employee?: FaceKey;
  employee_name?: string;
  employee_role?: string;
  case_id?: string | null;
  case_code?: string | null;
  quote_state?: string | null;
  total_eur_excl_vat?: number | null;
  say?: string;
  card?: Card | null;
};

const FIRST: Record<Lang, string> = {
  en: "Hi, this is your AI team. What needs doing?",
  fr: "Bonjour, ici votre équipe IA. Qu'y a-t-il à faire ?",
};
const SERVER_TOOLS = [
  "ask_company",
  "start_repair_quote",
  "quote_status",
  "unbilled_visits",
  "dispatch_status",
  "blocked_parts",
  "hire_parts_coordinator",
  "find_bottlenecks",
  "hire_for_bottleneck",
] as const;
/** Who works on each tool while it runs, before the result names who answered. */
const TOOL_OWNER: Record<string, FaceKey> = {
  ask_company: "tom",
  start_repair_quote: "tom",
  quote_status: "tom",
  unbilled_visits: "billing",
  dispatch_status: "dispatch",
  blocked_parts: "parts",
  hire_parts_coordinator: "parts",
  find_bottlenecks: "tom",
  hire_for_bottleneck: "warranty",
};
const MEMBER: Record<FaceKey, { name: string; role: Record<Lang, string> }> = {
  tom: { name: "Tom", role: { en: "Repair quotes", fr: "Devis de réparation" } },
  billing: { name: "Billing chaser", role: { en: "Invoices", fr: "Factures" } },
  dispatch: { name: "Dispatch", role: { en: "Scheduling", fr: "Planning" } },
  parts: { name: "Parts coordinator", role: { en: "Parts", fr: "Pièces" } },
  warranty: { name: "Warranty claims assistant", role: { en: "Warranty claims", fr: "Garanties" } },
  renewals: { name: "Renewals assistant", role: { en: "Renewals", fr: "Renouvellements" } },
};
const TOOL_BUSY: Record<string, Record<Lang, string>> = {
  ask_company: { en: "Checking the company brain…", fr: "Recherche dans la mémoire de l'entreprise…" },
  start_repair_quote: { en: "Opening your case…", fr: "Ouverture du dossier…" },
  quote_status: { en: "Checking your quote…", fr: "Vérification du devis…" },
  unbilled_visits: { en: "Checking unbilled visits…", fr: "Vérification des visites non facturées…" },
  dispatch_status: { en: "Checking bookings…", fr: "Vérification du planning…" },
  blocked_parts: { en: "Checking blocked parts…", fr: "Vérification des pièces…" },
  hire_parts_coordinator: { en: "Parts coordinator…", fr: "Coordinateur pièces…" },
};
const isFace = (v: unknown): v is FaceKey => typeof v === "string" && v in MEMBER;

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

/** Moves the app to a card's page. */
function openTarget(t: string, id?: string | null): void {
  if (t === "quote" && id) go({ name: "job", id });
  else if (t === "billing") go({ name: "job", id: "thread_billing" });
  else if (t === "dispatch") go({ name: "job", id: "thread_dispatch" });
  else if (t === "parts") go({ name: "job", id: "thread_parts" });
  else if (t === "wiki") go({ name: "wiki" });
  else go({ name: "home" });
}

/** The details of an answer, under its spoken line: title, up to three rows and one action. */
function TurnCard({ card, face, onOpen }: { card: Card; face: FaceKey; onOpen: (c: Card) => void }) {
  return (
    <div className="voice-call-card">
      <div className="voice-call-card-head">
        <AgentFace face={face} size={28} label={MEMBER[face].name} fallback={<img src={`/faces/${face}.png`} alt="" width={28} height={28} style={{ display: "block" }} />} />
        <span className="voice-call-card-who">{MEMBER[face].name}</span>
      </div>
      <h3 className="voice-call-card-title">{card.title}</h3>
      {card.rows.length > 0 && (
        <ul className="voice-call-card-rows">
          {card.rows.slice(0, 3).map((r, i) => (
            <li key={i}>
              <span className="voice-call-card-label">
                {r.label}
                {r.date ? ` · ${r.date}` : ""}
              </span>
              {r.amount && <span className="voice-call-card-amount">{r.amount}</span>}
            </li>
          ))}
        </ul>
      )}
      {card.note && card.rows.length === 0 && <p className="voice-call-card-note">{card.note}</p>}
      {card.action && (
        <button type="button" className="chip-toggle voice-call-card-action" onClick={() => onOpen(card)}>
          {card.action.label} →
        </button>
      )}
    </div>
  );
}
const euro = (n: number) => `€${n.toFixed(2)}`;

function activityText(name: string, r: ToolResult): string | null {
  const code = r.case_code ?? r.case_id ?? "";
  if (name !== "start_repair_quote" && name !== "quote_status") return null;
  if (r.ok === false) return "Tom could not reach the case";
  if (r.total_eur_excl_vat != null && r.quote_state && r.quote_state !== "new" && r.quote_state !== "triaging")
    return `Quote ready: ${euro(r.total_eur_excl_vat)}`;
  if (name === "start_repair_quote") return `Opened case ${code}`.trim();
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
  // The AI employee speaking now: the face, name and transcript labels follow it. null = the team greeting.
  const [speaker, setSpeaker] = useState<FaceKey | null>(null);
  const speakerRef = useRef<FaceKey | null>(null);
  speakerRef.current = speaker;
  const lastCase = useRef<string | null>(null);
  // The last tool result: the next agent line shows its "say" (digits, not spelled-out words) and its card.
  const pending = useRef<{ say: string; card: Card | null; face: FaceKey } | null>(null);
  const face: FaceKey = speaker ?? "tom";

  const lastUser = useRef("");
  const onTool = useCallback(async (name: string, params: Record<string, unknown>): Promise<string> => {
    setBusyTool(name);
    const owner = TOOL_OWNER[name] ?? "tom";
    setSpeaker(owner);
    try {
      const res = await track(
        owner,
        fetch("/api/speech/tool", {
          method: "POST",
          credentials: "same-origin",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            name,
            language: params.language ?? langRef.current,
            question: params.question,
            description: params.description,
            utterance: lastUser.current,
            confirmed: params.confirmed === true,
            role: typeof params.role === "string" ? params.role : undefined,
          }),
        }),
      );
      const j = (await res.json()) as ToolResult;
      if (isFace(j.employee)) setSpeaker(j.employee);
      if (j.say) pending.current = { say: j.say, card: j.card ?? null, face: isFace(j.employee) ? j.employee : owner };
      if (j.case_id) {
        rememberCase(j.case_id);
        lastCase.current = j.case_id;
      }
      const text = activityText(name, j);
      if (text) setActs((a) => [...a, { id: nextId++, text, caseId: j.case_id ?? null }]);
      return JSON.stringify(j);
    } catch {
      return JSON.stringify({ ok: false, say: "The AI team did not answer. Ask the person to try again." });
    } finally {
      setBusyTool(null);
    }
  }, []);

  // open_in_app runs only here: it moves the app to a page and ends nothing.
  const openInApp = useCallback((params: Record<string, unknown>): string => {
    const t = String(params.target ?? "");
    openTarget(t, lastCase.current);
    return JSON.stringify({ ok: true, say: t === "approvals" || !t ? "The home screen with the approvals is open." : `The ${t} page is open.` });
  }, []);

  const conv = useConversation({
    clientTools: {
      ...Object.fromEntries(SERVER_TOOLS.map((n) => [n, (p: Record<string, unknown>) => onTool(n, p)])),
      open_in_app: (p: Record<string, unknown>) => openInApp(p),
    },
    onMessage: (m) => {
      if (!m.message) return;
      const user = m.source === "user";
      if (user) {
        lastUser.current = m.message.slice(0, 500);
        // Who answers is decided by the words, before the agent speaks: a repair is Tom's, an invoice the Billing chaser's.
        const route = routeRequest(m.message);
        if (route !== "ask" && isFace(route)) setSpeaker(route);
        setLines((l) => [...l, { role: "user", text: m.message, id: nextId++ }]);
        return;
      }
      // After a tool result, show our "say" (digits, €) and its card, not the spoken words ("one thousand nine hundred…").
      const p = pending.current;
      pending.current = null;
      const face = p?.face ?? speakerRef.current ?? undefined;
      const who = face ? MEMBER[face].name : "AI team";
      // Voice tags (<Gabe>…</Gabe>) pick the voice; they are not words to show.
      const text = p?.say ?? m.message.replace(/<\/?Gabe>/gi, "").trim();
      setLines((l) => [...l, { role: "agent", text, id: nextId++, who, face, card: p?.card ?? null }]);
    },
    onError: () => {
      setError("The voice line had a problem.");
      setTyping(true);
    },
  });
  const { status, isSpeaking, isMuted, setMuted, startSession, endSession } = conv;
  const live = status === "connected";
  const connecting = status === "connecting";

  // The face follows the call: talking while Tom speaks, listening while the line is open to the person.
  useEffect(() => {
    setTalking(face, live && isSpeaking);
    setListening(face, live && !isSpeaking && !isMuted);
    return () => {
      setTalking(face, false);
      setListening(face, false);
    };
  }, [face, live, isSpeaking, isMuted]);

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
      setError("The microphone is blocked. Type instead.");
      setTyping(true);
      return;
    }
    const res = await fetch("/api/speech/session", { method: "POST", credentials: "same-origin" }).catch(() => null);
    const j = res ? await res.json().catch(() => null) : null;
    if (!res?.ok || !j?.ok) {
      setError("The voice line is busy right now. Type instead.");
      setTyping(true);
      return;
    }
    maxSeconds.current = Number(j.max_seconds) || 180;
    setLines([]);
    setSpeaker(null);
    try {
      await startSession({
        conversationToken: j.token,
        connectionType: "webrtc",
        overrides: { agent: { language: lang, firstMessage: FIRST[lang] }, tts: { voiceId: j.voice_id } },
      });
    } catch {
      setError("The voice line did not connect. Type instead.");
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
      // The same routing as the home composer.
      const route = routeRequest(text);
      form.append("route", route);
      const owner: FaceKey = route === "ask" ? "tom" : route;
      setSpeaker(owner);
      const res = await track(owner, fetch("/api/speech/turn", { method: "POST", body: form, credentials: "same-origin" }));
      const j = await res.json();
      if (!res.ok || !j.ok) throw new Error();
      const who: FaceKey = isFace(j.employee) ? j.employee : owner;
      setSpeaker(who);
      setLines((l) => [
        ...l,
        { role: "agent", text: String(j.say ?? j.reply ?? ""), id: nextId++, who: MEMBER[who].name, face: who, card: (j.card as Card | null) ?? null },
      ]);
      if (j.case_id) {
        rememberCase(j.case_id);
        lastCase.current = j.case_id;
        const v = j.view as { meta?: { case_code?: string }; quote?: { state?: string; value_cents?: number; lines?: unknown[] } } | null;
        const r: ToolResult = {
          ok: true,
          case_id: j.case_id,
          case_code: v?.meta?.case_code ?? null,
          quote_state: v?.quote?.state ?? null,
          total_eur_excl_vat: v?.quote?.lines?.length ? (v.quote.value_cents ?? 0) / 100 : null,
        };
        const t = activityText("start_repair_quote", r);
        if (t) setActs((a) => [...a, { id: nextId++, text: t, caseId: j.case_id }]);
      }
    } catch {
      setLines((l) => [...l, { role: "agent", text: "Sorry, I did not get that. Please try again.", id: nextId++ }]);
    } finally {
      setSending(false);
    }
  };

  const fr = lang === "fr";
  const statusLine = busyTool
    ? TOOL_BUSY[busyTool]?.[lang] ?? (fr ? "L'équipe travaille…" : "The team is working…")
    : connecting
      ? fr ? "Connexion…" : "Connecting…"
      : live
        ? isSpeaking
          ? fr ? "Parle" : "Talking"
          : isMuted
            ? fr ? "Micro coupé" : "Microphone muted"
            : fr ? "À l'écoute…" : "Listening…"
        : typing
          ? sending ? (fr ? "Écrit…" : "Typing…") : fr ? "Écrivez à l'équipe" : "Type to the team"
          : fr ? "Prêt à appeler" : "Ready to call";
  const mm = `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, "0")}`;

  return (
    <motion.div className="app-scrim" onClick={onClose} {...FADE}>
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="Talk to your AI team"
        className="app-dialog voice-call"
        onClick={(e) => e.stopPropagation()}
        {...pop}
      >
        <button type="button" className="app-toast-close voice-call-x" aria-label="Close and end call" onClick={onClose}>
          <TIcon name="close" size={16} />
        </button>
        <div className="voice-call-face">
          <AgentFace
            key={face}
            face={face}
            size={180}
            label={speaker ? MEMBER[speaker].name : "AI team"}
            fallback={<img src={`/faces/${face}.png`} alt="" width={140} height={140} style={{ display: "block", margin: "0 auto", objectFit: "contain" }} />}
          />
        </div>
        <div className="voice-call-head">
          <h2 className="app-dialog-title">{fr ? "Parlez à votre équipe IA" : "Talk to your AI team"}</h2>
          <p className="app-dialog-body voice-call-status" role="status" aria-live="polite">
            {speaker ? `${MEMBER[speaker].name} · ${MEMBER[speaker].role[lang]} · ` : ""}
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
                ? "Parlez français ou anglais. Essayez : « Le congélateur de ma boulangerie est en panne » ou « Quels sont nos plus gros problèmes ? »."
                : "Speak French or English. Try: “My bakery freezer died” or “What are our biggest problems?”"}
            </p>
          ) : (
            lines.map((l) => (
              <div key={l.id} className={`voice-call-turn ${l.role}`}>
                <p className={`voice-call-line ${l.role}`}>
                  {l.who && <strong>{l.who}: </strong>}
                  {l.text}
                </p>
                {l.card && (
                  <TurnCard
                    card={l.card}
                    face={l.face ?? "tom"}
                    onOpen={(c) => {
                      onClose();
                      openTarget(c.action!.target, c.action!.id ?? lastCase.current);
                    }}
                  />
                )}
              </div>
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
              placeholder={fr ? "Qu'y a-t-il à faire ?" : "What needs doing?"}
              aria-label="Type to the team"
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
                {typing ? (fr ? "Réessayer la voix" : "Try voice again") : fr ? "Appeler" : "Start call"}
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
        <p className="voice-call-note">{fr ? "Voix IA." : "AI voices."}</p>
      </motion.div>
    </motion.div>
  );
}

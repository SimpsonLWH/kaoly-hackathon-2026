import { motion } from "motion/react";
import { type CSSProperties, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { replyWord } from "./shared/cardText";
import { BEAN, CLAY, mascotUrl } from "./agent-accent";
import { AgentFace } from "./agent-face";
import type { FaceKey } from "./agent-mood";
import { api } from "./api";
import { fileProblem, pastedFile } from "./attach-check";
import {
  activeMention,
  flatItems,
  insertMention,
  type KnownPerson,
  type MentionItem,
  type MentionSource,
  mentionGroups,
  pickedThreads,
  ROUTINE_TILE,
} from "./composer-mentions";
import { contentApi } from "./content-api";
import { DictateButton } from "./dictation";
import { loadDraft, saveDraft } from "./drafts";
import { enabled } from "./features";
import { type GlyphName, TIcon } from "./glyphs";
// The composer's surface tokens, wherever a composer is drawn (home, thread, wiki chat).
import "./composer.css";
import { useOnline } from "./online";
import { type MenuGroup, PopupMenu } from "./popup-menu";
import { plainError } from "./request";
import { go } from "./router";
import type { Attachment } from "./types";

const noKnown = (): KnownPerson[] => [];

/** The badge on the composer's privacy and access control: a rounded eight-sided seal with a check, 16px, as the reference's. */
function PrivacyShield() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 3l6.4 2.6L21 12l-2.6 6.4L12 21l-6.4-2.6L3 12l2.6-6.4Z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

// The pieces every screen uses, drawn as the apps draw them: outline icons, the agent's logo,
// the composer and the buttons.

/** One spring for everything a click moves: critically damped, a tap has no momentum to overshoot. */
const CONFIRMS_WARNING = /^yes,? send it anyway[.!]?$/i;

export const SPRING = { type: "spring", duration: 0.3, bounce: 0 } as const;

export type IconName =
  | "newJob"
  | "search"
  | "needsYou"
  | "activity"
  | "settings"
  | "attach"
  | "send"
  | "panel"
  | "close"
  | "done"
  | "mac"
  | "chevron"
  | "running"
  | "allJobs"
  | "pin";

// The web app's icons are outline icons from glyphs.tsx (one module; no dot-matrix icons).
const ICON_FOR: Record<IconName, GlyphName> = {
  newJob: "plus",
  search: "search",
  needsYou: "alert",
  activity: "activity",
  settings: "settings",
  attach: "attach",
  send: "send",
  panel: "sidebar",
  close: "close",
  done: "check",
  mac: "monitor",
  chevron: "chevronDown",
  running: "running",
  allJobs: "books",
  pin: "pin",
};

export function Icon({ name, size = 20, className }: { name: IconName; size?: number; className?: string }) {
  return <TIcon name={ICON_FOR[name]} size={size} className={className} />;
}

/** The person's agent character, for the logo: the default one until the person has picked a character. */
export function useAgentSlug(): string {
  // The default character until a choice can be stored.
  return BEAN.slug;
}

/** The logo: a still character, no animation. Pass no slug before sign-in and it is the default one. */
export function AgentLogo({
  size = 44,
  slug,
  face,
  faceSize,
}: {
  size?: number;
  slug?: string;
  face?: FaceKey;
  /** The live face's size, when it differs from the picture's. */
  faceSize?: number;
}) {
  const img = <img className="agent-logo" src={mascotUrl(slug ?? BEAN.slug)} width={size} height={size} alt="" />;
  return face ? <AgentFace face={face} size={faceSize ?? size} fallback={img} /> : img;
}

type ButtonKind = "primary" | "secondary" | "glass" | "text";

export function Button(props: {
  kind?: ButtonKind;
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  type?: "button" | "submit";
  label?: string;
  className?: string;
}) {
  return (
    <button
      type={props.type ?? "button"}
      className={`button button-${props.kind ?? "secondary"}${props.className ? ` ${props.className}` : ""}`}
      onClick={props.onClick}
      disabled={props.disabled}
      aria-label={props.label}
    >
      {props.children}
    </button>
  );
}

/** What the composer accepts (CHAT-CONTRACT.md §2): images, PDFs and text. */
const ACCEPT = "image/png,image/jpeg,image/gif,image/webp,application/pdf";
/** Most files one message carries. */
const MAX_FILES = 5;
/** Most characters one message carries. */
// Matches the server (convex/messages.ts MAX_USER_TEXT): a longer message would be refused.
const MAX_CHARS = 20_000;
/** The start of the refusal line a send gets while a reply is still running. */
const WAIT_FOR_REPLY = "Wait for the reply to finish";
/** Shown when Enter is pressed while a reply is still on its way (the words stay in the box). */
const STILL_ANSWERING = "Still answering. Your message stays here: press send when it's done.";
/** The text box grows to this height, then scrolls. */
const MAX_TEXT_HEIGHT = 320;

/** A file on its way into the composer: uploading, ready to send, or refused. */
interface Upload {
  key: string;
  file: File;
  preview?: string;
  status: "uploading" | "ready" | "failed";
  attachment?: Attachment;
  error?: string;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** The composer: grows with what's typed, Return sends, Shift-Return starts a new line. `modes`
 * adds a job's @, + and privacy tools; privacy opens the thread's Permissions. Files can be attached by the paperclip, by
 * drag and drop, or by pasting an image; they upload as they're picked. */
export function Composer(props: {
  placeholder: string;
  /** False (or a throw) means it didn't go: the words and files come back into the composer. */
  onSend: (
    text: string,
    mode: "everyone" | "private",
    attachments: Attachment[],
    /** The other threads the text points at (picked from the @ menu), for the server to read as background. */
    mentions: { kind: "thread"; threadId: string }[],
    // biome-ignore lint/suspicious/noConfusingVoidType: a send handler may return nothing, a boolean, or a promise of either; void is the "no result" type
  ) => void | boolean | Promise<void | boolean>;
  /** The plain reason the last send failed ("Wait for the reply to finish..."), read right after a send returns false. */
  failureReason?: () => string | null;
  modes?: boolean;
  /** The thread's permission setting ("Auto") and what opens its Permissions. */
  privacy?: { label: string; onOpen?: () => void; menu?: MenuGroup[] };
  /** Who @ can mention: the thread's people, the owner's routines, and the owner's agent. */
  mentions?: MentionSource;
  /** Replies the agent suggests, shown as chips above the box; a chip sends its text. */
  suggestions?: string[];
  onSuggest?: (text: string) => void;
  /** The agent's accent: the round button is a Talk button in it while the box is empty. */
  accent?: string;
  autoFocus?: boolean;
  large?: boolean;
  /** The text the box opens with (a prefill). */
  initial?: string;
  /** Keeps what is typed under this name, so it survives a reload or leaving the thread, and goes when it is sent. Give the box a
   * `key` of the same name, so it starts afresh for each. */
  draftKey?: string;
  /** The same draft kept on the server: it fills the box when it arrives and nothing has been typed, and every change is written
   * after a short pause. The browser copy stays as the fallback. */
  serverDraft?: { value: string | null | undefined; save: (text: string) => void; clear: () => void };
  /** While the job runs: with nothing typed, the send button becomes Stop (typing turns it back). */
  onStop?: () => void;
  /** Esc in the box with no menu open: stops the run. Given while the typing tab stands in for Stop (spec 2026-11-11-1315). */
  onEscapeStop?: () => void;
  /** While a reply is on its way or waits for approval: nothing sends, and the button stays Stop even
   * with words typed (they stay in the box for later). */
  locked?: boolean;
  /** A card waits for your Go: while locked, a plain yes or no still goes, because the server reads it as the answer. */
  approvalWaiting?: boolean;
  /** A run of the thread is going: a message typed now is kept (`onQueue`) and goes out when the run ends; the button is Stop only while
   * the box is empty. Files are not queued; they wait for the reply to end. */
  queueing?: boolean;
  onQueue?: (text: string, mentions?: { kind: "thread"; threadId: string }[]) => Promise<boolean>;
  /** Cmd/Ctrl+Return: the typed words (or, with an empty box, the message waiting first) go now, stopping the run at a safe point. */
  onInterrupt?: (text: string, mentions?: { kind: "thread"; threadId: string }[]) => Promise<boolean>;
  onSendFirstQueuedNow?: () => void;
  /** A box that starts something new: with no connection it keeps the words and says so, instead of
   * sending later on its own. Send is a clear action, so it waits until the connection is back. */
  needsConnection?: boolean;
}) {
  const online = useOnline();
  const offline = !!props.needsConnection && !online;
  const [text, setText] = useState(() => props.initial ?? (props.draftKey ? loadDraft(props.draftKey) : ""));
  const draftKey = props.draftKey;
  useEffect(() => {
    // A prefill the person hasn't touched is not their draft: it neither replaces a saved one nor is saved itself.
    if (draftKey && text !== props.initial) saveDraft(draftKey, text);
  }, [draftKey, text, props.initial]);
  // The server's copy of the draft. `known` is the text the server is believed to hold: the answer when it first arrives, then each
  // write. The box fills from it once (an untouched box only), the browser's copy goes up when the server has none, and any
  // change from `known` is written after a short pause, or at once when the box goes away.
  const server = props.serverDraft;
  const serverValue = server?.value;
  const known = useRef<string | null>(null);
  const latest = useRef(text);
  latest.current = text;
  const waiting = useRef(false);
  const startText = useRef(text);
  const save = server?.save;
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once, when the server's answer first arrives
  useEffect(() => {
    if (!server || serverValue === undefined || known.current !== null) return;
    // A prefill is not a draft: nothing is written for it until it is changed.
    if (props.initial !== undefined) {
      known.current = text;
      return;
    }
    known.current = serverValue ?? "";
    // An untouched box takes the server's words. Words typed before the answer, or the browser's own copy when the server has none,
    // differ from `known`, so the write below sends them up.
    if (text === startText.current && serverValue !== null && serverValue !== text) setText(serverValue);
  }, [serverValue]);
  useEffect(() => {
    if (!save || known.current === null || text === known.current) return;
    waiting.current = true;
    const timer = setTimeout(() => {
      waiting.current = false;
      known.current = text;
      save(text);
    }, 800);
    return () => clearTimeout(timer);
  }, [text, save]);
  // Leaving within the pause still writes the latest words, so the other device never gets the older copy.
  useEffect(
    () => () => {
      if (waiting.current && save) save(latest.current);
    },
    [save],
  );
  const [menu, setMenu] = useState<null | "plus">(null);
  // The @ menu opens while the caret sits in an @ query; Escape closes it for that @ only.
  const [caret, setCaret] = useState(0);
  const [atDismissed, setAtDismissed] = useState<number | null>(null);
  const [highlight, setHighlight] = useState(0);
  const pendingCaret = useRef<number | null>(null);
  // Threads picked from the @ menu: the title written into the text, and the thread it stands for.
  const threadPicks = useRef(new Map<string, string>());
  const mention = props.modes && props.mentions ? activeMention(text, caret) : null;
  // People you know come from memory while something is typed after the @; the thread's own people stay first.
  const useKnown = props.mentions?.useKnown ?? noKnown;
  const knownPeople = useKnown(mention ? mention.query : null);
  const atGroups =
    mention && props.mentions && atDismissed !== mention.start
      ? mentionGroups(
          mention.query,
          props.mentions.people,
          props.mentions.routines,
          props.mentions.agent,
          knownPeople,
          props.mentions.threads ?? [],
        )
      : [];
  const atItems = flatItems(atGroups);
  const atOpen = atItems.length > 0;
  const lit = Math.min(highlight, Math.max(0, atItems.length - 1));
  // A pick, a mention typed, or an @ button press puts the caret where the text wants it.
  useLayoutEffect(() => {
    if (pendingCaret.current === null || !area.current) return;
    area.current.setSelectionRange(pendingCaret.current, pendingCaret.current);
    setCaret(pendingCaret.current);
    pendingCaret.current = null;
  }, [text]);

  // Each menu's button and popover share one wrapper, so a press inside it is not "outside".
  const atWrap = useRef<HTMLDivElement>(null);
  const atBtn = useRef<HTMLButtonElement>(null);
  const plusWrap = useRef<HTMLDivElement>(null);
  const plusBtn = useRef<HTMLButtonElement>(null);
  const mentionStart = mention?.start ?? null;
  // Every open menu closes on a press outside it, on Escape (focus back to its button), when the
  // window loses focus, and when the thread scrolls (a menu's own list may scroll).
  useEffect(() => {
    if (menu === null && !atOpen) return;
    const dismissAt = () => {
      if (mentionStart !== null) setAtDismissed(mentionStart);
    };
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (menu === "plus" && !plusWrap.current?.contains(target)) setMenu(null);
      if (atOpen && !atWrap.current?.contains(target) && !area.current?.contains(target)) dismissAt();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (menu) {
        const back = plusBtn.current;
        setMenu(null);
        back?.focus();
      } else if (atOpen) {
        dismissAt();
        area.current?.focus();
      }
    };
    const closeAll = () => {
      setMenu(null);
      dismissAt();
    };
    const onScroll = (e: Event) => {
      const target = e.target;
      if (target instanceof Element && target.closest(".composer-pop")) return;
      closeAll();
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("blur", closeAll);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("blur", closeAll);
      window.removeEventListener("scroll", onScroll, true);
    };
    // The effect follows whether a menu is open and which @ it belongs to; the handlers read the rest.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menu, atOpen, mentionStart]);
  // Create new (the composer +): a document or deck opens at once, empty; a recording starts and opens.
  async function makeThing(kind: "docs" | "decks" | "recordings") {
    setMenu(null);
    try {
      if (kind === "docs") {
        const doc = await contentApi.createDoc("Untitled document");
        go({ name: "content", section: "docs", id: doc.id });
      } else if (kind === "decks") {
        const deck = await contentApi.createDeck("Untitled deck");
        go({ name: "content", section: "decks", id: deck.id });
      } else {
        const rec = await contentApi.startRecording("Recording");
        go({ name: "content", section: "recordings", id: rec.id });
      }
    } catch {
      setNote("That didn't work. Try again.");
    }
  }
  const [sending, setSending] = useState(false);
  const inFlight = useRef(false);
  const [picks, setPicks] = useState<Upload[]>([]);
  const [dragging, setDragging] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const seq = useRef(0);
  const dragDepth = useRef(0);
  const picksRef = useRef(picks);
  picksRef.current = picks;

  // Private messages go to your own agent only, which takes no files; the job's are for everyone.
  const filesAllowed = enabled("attachments");

  // Height follows the text, measured before paint so the box never jumps.
  useLayoutEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, MAX_TEXT_HEIGHT)}px`;
    el.style.overflowY = el.scrollHeight > MAX_TEXT_HEIGHT ? "auto" : "hidden";
  }, [text]);

  useEffect(() => {
    if (props.autoFocus) area.current?.focus();
  }, [props.autoFocus]);

  // Previews this composer made are released when it goes away.
  useEffect(
    () => () =>
      picksRef.current.forEach((p) => {
        if (p.preview) URL.revokeObjectURL(p.preview);
      }),
    [],
  );

  // Files go up one after another, so the server stores them in the order they were picked and the thread shows them in that order.
  const uploadQueue = useRef<Promise<unknown>>(Promise.resolve());
  function uploadOne(pick: Upload) {
    const turn = uploadQueue.current.then(() => api.upload(pick.file));
    uploadQueue.current = turn.catch(() => undefined);
    turn
      .then((attachment) =>
        setPicks((all) => all.map((p) => (p.key === pick.key ? { ...p, status: "ready", attachment } : p))),
      )
      .catch((e: unknown) =>
        setPicks((all) =>
          all.map((p) =>
            p.key === pick.key ? { ...p, status: "failed", error: plainError(e, "That file can't be attached.") } : p,
          ),
        ),
      );
  }

  function addFiles(list: FileList | File[]) {
    const files = Array.from(list);
    const room = Math.max(0, MAX_FILES - picks.length);
    setNote(
      files.length > room ? `Only ${MAX_FILES} files go with a message. ${files.length - room} not added.` : null,
    );
    const added = files.slice(0, room).map((file): Upload => {
      seq.current += 1;
      // Too big or the wrong kind: one plain line on the chip at once, and nothing is uploaded.
      const problem = fileProblem(file);
      return {
        key: `file-${seq.current}`,
        file,
        preview: !problem && file.type.startsWith("image/") ? URL.createObjectURL(file) : undefined,
        status: problem ? "failed" : "uploading",
        ...(problem ? { error: problem } : {}),
      };
    });
    if (!added.length) return;
    setPicks((all) => [...all, ...added]);
    added.filter((p) => p.status === "uploading").forEach(uploadOne);
  }

  function removePick(key: string) {
    const gone = picks.find((p) => p.key === key);
    if (gone?.preview) URL.revokeObjectURL(gone.preview);
    if (gone?.attachment) void api.discard(gone.attachment.id).catch(() => undefined);
    setPicks((all) => all.filter((p) => p.key !== key));
    setNote(null);
  }

  // The reply finished: the "still answering" line has done its job.
  useEffect(() => {
    if (!props.locked) setNote((n) => (n === STILL_ANSWERING || n?.startsWith(WAIT_FOR_REPLY) ? null : n));
  }, [props.locked]);

  const uploading = picks.some((p) => p.status === "uploading");
  const ready = picks.flatMap((p) => (p.status === "ready" && p.attachment ? [p.attachment] : []));
  // Locked means no new message, except a bare yes/no while a card waits: the server decides whether it answers (R7).
  // The warning card tells the person to say "yes, send it anyway": that phrase answers the card too (the server reads it,
  // convex/chatApprovals.ts); queued behind the card it could never go, because the run waits for that very reply.
  const answersCard =
    !!props.approvalWaiting &&
    ready.length === 0 &&
    (["approve", "decline"].includes(replyWord(text)) || CONFIRMS_WARNING.test(text.trim()));
  // A run is going: the words are kept in the queue (R9) instead of sent, unless they answer the waiting card. Files cannot wait.
  // A message that @-mentions threads is never kept in the queue (the queue holds words only): it goes by the ordinary send, which takes it
  // in the run's reply window and otherwise says the reply is still being made.
  const mentionsThreads = pickedThreads(text.trim(), threadPicks.current).length > 0;
  const queues = !!props.queueing && !!props.onQueue && !answersCard && !mentionsThreads;
  const sendsWhileBusy = !!props.queueing && !answersCard && mentionsThreads;
  // A file the composer already refused (too big, wrong kind) keeps Send off until it is taken away. Enter still answers with why.
  const refusedFile = picks.some((p) => p.status === "failed");
  const ok =
    (text.trim().length > 0 || ready.length > 0) &&
    !sending &&
    !uploading &&
    (!props.locked || answersCard || queues || sendsWhileBusy) &&
    !(queues && ready.length > 0) &&
    !offline;

  // One press sends once (Send is off while it goes). When the send doesn't go through, the words and
  // files come back into the composer, so nothing typed is lost.
  async function send(now = false) {
    // Enter while a reply is on its way keeps the words, and says why nothing went.
    if (props.locked && !answersCard && !queues && !sendsWhileBusy && text.trim() && !inFlight.current) {
      setNote(STILL_ANSWERING);
      return;
    }
    // A second Enter before the page redraws is still the same send.
    if (!ok || inFlight.current) return;
    // A file that can't go is never dropped on the way: the message waits until it is taken off.
    if (picksRef.current.some((p) => p.status === "failed")) {
      setNote("One file can't be sent. Take it off, then send.");
      return;
    }
    inFlight.current = true;
    const value = text.trim();
    const kept = picksRef.current;
    setText("");
    setPicks([]);
    setNote(null);
    setSending(true);
    let sent = true;
    try {
      sent =
        queues && now && props.onInterrupt
          ? (await props.onInterrupt(value, pickedThreads(value, threadPicks.current))) !== false
          : queues && props.onQueue
            ? (await props.onQueue(value, pickedThreads(value, threadPicks.current))) !== false
            : (await props.onSend(value, "everyone", ready, pickedThreads(value, threadPicks.current))) !== false;
    } catch {
      sent = false;
    } finally {
      inFlight.current = false;
      setSending(false);
      area.current?.focus();
    }
    if (sent) {
      for (const p of kept) if (p.preview) URL.revokeObjectURL(p.preview);
      // Sent: the draft is gone on the server too, whether or not the box is still on screen.
      threadPicks.current.clear();
      known.current = "";
      props.serverDraft?.clear();
    } else {
      setText((now) => (now ? now : value));
      setPicks((now) => (now.length ? now : kept));
      const reason = props.failureReason?.();
      setNote(
        reason
          ? `${reason} Your message is back in the box.`
          : "That didn't send. Your message is back in the box: press send to try again.",
      );
      // Back in storage too, in case the thread was left while it was sending.
      if (draftKey && loadDraft(draftKey) === "") saveDraft(draftKey, value);
    }
  }

  // The @ button writes an @ at the caret, which opens the menu as typing does.
  function pressAt() {
    const el = area.current;
    const at = el ? el.selectionStart : text.length;
    const before = text.slice(0, at);
    const sep = before && !/\s$/.test(before) ? " " : "";
    const next = `${before}${sep}@${text.slice(at)}`;
    pendingCaret.current = before.length + sep.length + 1;
    setAtDismissed(null);
    setMenu(null);
    setHighlight(0);
    setText(next);
    el?.focus();
  }

  function pickMention(item: MentionItem) {
    // A thread is remembered by the words written for it, so the send can name it for the server.
    if (item.kind === "thread") threadPicks.current.set(item.name, item.threadId);
    const r = insertMention(text, caret, item);
    pendingCaret.current = r.caret;
    // The pick closes the menu for this @: the text after it is no longer a query.
    setAtDismissed(mention?.start ?? null);
    setHighlight(0);
    setText(r.text);
    area.current?.focus();
  }

  return (
    <form
      className={`composer${props.large ? " composer-large" : ""}${dragging ? " composer-dragging" : ""}`}
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
      onDragEnter={(e) => {
        if (!filesAllowed || !e.dataTransfer.types.includes("Files")) return;
        dragDepth.current += 1;
        setDragging(true);
      }}
      onDragLeave={() => {
        dragDepth.current -= 1;
        if (dragDepth.current <= 0) {
          dragDepth.current = 0;
          setDragging(false);
        }
      }}
      onDragOver={(e) => {
        if (filesAllowed && e.dataTransfer.types.includes("Files")) e.preventDefault();
      }}
      onDrop={(e) => {
        dragDepth.current = 0;
        setDragging(false);
        if (!filesAllowed || !e.dataTransfer.files.length) return;
        e.preventDefault();
        addFiles(e.dataTransfer.files);
      }}
    >
      {(offline || note) && (
        <p className="composer-note" role="status">
          {offline ? "You're offline. Your message is kept here: send it when you're back online." : note}
        </p>
      )}
      {/* The agent's suggested replies sit inside the box, above the editor, until something is typed. */}
      {props.suggestions && props.suggestions.length > 0 && !text && (
        <div className="composer-chips" role="group" aria-label="Suggested replies">
          {props.suggestions.map((s) => (
            <button key={s} type="button" className="composer-chip" onClick={() => props.onSuggest?.(s)}>
              {s}
            </button>
          ))}
        </div>
      )}
      <textarea
        ref={area}
        rows={1}
        value={text}
        maxLength={MAX_CHARS}
        placeholder={props.placeholder}
        onChange={(e) => {
          const value = e.target.value.slice(0, MAX_CHARS);
          setText(value);
          setCaret(Math.min(e.target.selectionStart, value.length));
          setHighlight(0);
          setNote(
            e.target.value.length > MAX_CHARS
              ? `A message holds up to ${MAX_CHARS.toLocaleString()} characters. The rest was cut off.`
              : null,
          );
        }}
        onSelect={(e) => setCaret(e.currentTarget.selectionStart)}
        onKeyDown={(e) => {
          // The @ menu takes the arrows, Return and Tab to pick, and Escape to close.
          if (atOpen && !e.nativeEvent.isComposing) {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              const step = e.key === "ArrowDown" ? 1 : -1;
              setHighlight((lit + step + atItems.length) % atItems.length);
              return;
            }
            if (e.key === "Enter" || e.key === "Tab") {
              const item = atItems[lit];
              if (item) {
                e.preventDefault();
                pickMention(item);
                return;
              }
            }
            if (e.key === "Escape" && mention) {
              e.preventDefault();
              setAtDismissed(mention.start);
              return;
            }
          }
          // While the typing tab shows there is no Stop square, as on the reference: Esc in the box stops the run instead.
          if (e.key === "Escape" && props.onEscapeStop && menu === null && !atOpen && !e.nativeEvent.isComposing) {
            e.preventDefault();
            props.onEscapeStop();
            return;
          }
          if (
            e.key === "Enter" &&
            (e.metaKey || e.ctrlKey) &&
            !e.nativeEvent.isComposing &&
            props.queueing &&
            !answersCard
          ) {
            // Like Claude: Cmd+Return stops the run and sends now. An empty box sends the message already waiting.
            e.preventDefault();
            if (text.trim()) void send(true);
            else props.onSendFirstQueuedNow?.();
            return;
          }
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            void send();
          }
        }}
        onPaste={(e) => {
          // Pasted text pastes as usual, except a paste over the message limit: that becomes a "Pasted text" file on the message.
          // An image in the clipboard becomes an attachment too.
          const long = e.clipboardData.getData("text/plain");
          if (long.length > MAX_CHARS && filesAllowed) {
            e.preventDefault();
            addFiles([pastedFile(long)]);
            return;
          }
          const images = Array.from(e.clipboardData.files).filter((f) => f.type.startsWith("image/"));
          if (!images.length || !filesAllowed) return;
          e.preventDefault();
          addFiles(images);
        }}
        aria-label={props.placeholder}
      />
      {picks.length > 0 && (
        <div className="attach-list">
          {picks.map((p) => (
            <AttachmentChip
              key={p.key}
              name={p.file.name}
              size={p.file.size}
              type={p.file.type}
              preview={p.preview}
              uploading={p.status === "uploading"}
              error={p.error}
              onRemove={() => removePick(p.key)}
            />
          ))}
        </div>
      )}
      <div className="composer-bar">
        <div className="composer-tools">
          {!props.modes && enabled("attachments") && (
            <button
              type="button"
              className="attach"
              aria-label="Add files"
              title={filesAllowed ? "Add files" : "Files go to everyone in the job"}
              disabled={!filesAllowed || picks.length >= MAX_FILES}
              onClick={() => picker.current?.click()}
            >
              {/* A paperclip: the dotted "attach" icon disappears on the light field. */}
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
                <path d="M21 11.5 12.6 19.9a5.5 5.5 0 0 1-7.8-7.8l8.5-8.5a3.7 3.7 0 0 1 5.2 5.2l-8.5 8.5a1.8 1.8 0 0 1-2.6-2.6l7.8-7.8" />
              </svg>
            </button>
          )}
          <input
            ref={picker}
            type="file"
            multiple
            accept={ACCEPT}
            hidden
            onChange={(e) => {
              addFiles(e.target.files ?? []);
              e.target.value = "";
            }}
          />
          {props.modes && (
            <>
              {/* @ mentions someone in the thread; + adds a file, a document, a deck or a recording. */}
              {enabled("mentions") && (
                <div className="composer-menu-wrap" ref={atWrap}>
                  <button
                    ref={atBtn}
                    type="button"
                    className="composer-tool"
                    aria-label="Mention someone"
                    data-tip="Mention"
                    aria-expanded={atOpen}
                    aria-haspopup="listbox"
                    onClick={pressAt}
                  >
                    <TIcon name="atSign" size={14} stroke={2} />
                  </button>
                  {atOpen && (
                    // biome-ignore lint/a11y/useAriaActivedescendantWithTabindex: focus stays in the composer textarea, which moves the active mention via aria-activedescendant
                    <div
                      className="composer-pop composer-at"
                      role="listbox"
                      aria-label="Mention"
                      aria-activedescendant={atItems[lit] ? `mention-${lit}` : undefined}
                    >
                      {(() => {
                        let index = -1;
                        return atGroups.map((group) => (
                          <div key={group.title} role="group" aria-label={group.title} className="composer-at-group">
                            <p className="composer-at-title">{group.title}</p>
                            {group.items.map((item) => {
                              index += 1;
                              const i = index;
                              return (
                                <button
                                  key={item.key}
                                  id={`mention-${i}`}
                                  type="button"
                                  role="option"
                                  aria-selected={i === lit}
                                  className={i === lit ? "on" : undefined}
                                  onMouseEnter={() => setHighlight(i)}
                                  onMouseDown={(e) => e.preventDefault()}
                                  onClick={() => pickMention(item)}
                                >
                                  {(item.kind === "person" || item.kind === "known") && (
                                    <Avatar name={item.name} size={20} />
                                  )}
                                  {item.kind === "thread" && (
                                    <span className="composer-at-tile composer-at-thread">
                                      <TIcon name="chat" size={14} stroke={1.5} />
                                    </span>
                                  )}
                                  {item.kind === "routine" && (
                                    <span
                                      className="composer-at-tile"
                                      style={{ background: ROUTINE_TILE[item.icon].colour }}
                                    >
                                      <TIcon name={ROUTINE_TILE[item.icon].glyph} size={14} stroke={1.5} />
                                    </span>
                                  )}
                                  {item.kind === "agent" && (
                                    <img
                                      className="composer-at-mascot"
                                      src={mascotUrl(item.slug)}
                                      width={20}
                                      height={20}
                                      alt=""
                                    />
                                  )}
                                  {item.kind === "agent" ? (
                                    <span className="composer-at-agent">
                                      <span className="composer-at-name">{item.name}</span>
                                      <span className="composer-at-sub">{item.owner}&apos;s agent</span>
                                    </span>
                                  ) : item.kind === "known" ? (
                                    <span className="composer-at-agent">
                                      <span className="composer-at-label">{item.name}</span>
                                      <span className="composer-at-sub">
                                        {item.relationship ?? (item.name === item.email ? "" : item.email)}
                                      </span>
                                    </span>
                                  ) : (
                                    <span className="composer-at-label">{item.name}</span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        ));
                      })()}
                    </div>
                  )}
                </div>
              )}
              {(enabled("attachments") || enabled("content-items")) && (
                <div className="composer-menu-wrap" ref={plusWrap}>
                  <button
                    ref={plusBtn}
                    type="button"
                    className="composer-tool"
                    aria-label="Create new"
                    data-tip="Create new"
                    aria-expanded={menu === "plus"}
                    onClick={() => setMenu(menu === "plus" ? null : "plus")}
                  >
                    <TIcon name="plus" size={14} stroke={2} />
                  </button>
                  {menu === "plus" && (
                    <div className="composer-pop" role="menu" aria-label="Create new">
                      {enabled("attachments") && (
                        <button
                          type="button"
                          role="menuitem"
                          disabled={!filesAllowed}
                          onClick={() => {
                            setMenu(null);
                            picker.current?.click();
                          }}
                        >
                          <TIcon name="attach" size={16} />
                          Add files
                        </button>
                      )}
                      {enabled("attachments") && enabled("content-items") && (
                        // biome-ignore lint/a11y/useFocusableInteractive: a decorative menu divider; a separator is not a focus target, so it needs no tab stop
                        // biome-ignore lint/a11y/useAriaPropsForRole: a decorative menu divider; a separator is not a focus target, so it needs no tab stop
                        <div className="composer-pop-sep" role="separator" />
                      )}
                      {enabled("content-items") && (
                        <>
                          <button type="button" role="menuitem" onClick={() => void makeThing("docs")}>
                            <TIcon name="doc" size={16} />
                            New doc
                          </button>
                          <button type="button" role="menuitem" onClick={() => void makeThing("decks")}>
                            <TIcon name="monitor" size={16} />
                            New deck
                          </button>
                          <button type="button" role="menuitem" onClick={() => void makeThing("recordings")}>
                            <TIcon name="mic" size={16} />
                            New recording
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}
              {props.privacy?.menu && (
                <PopupMenu
                  up
                  align="start"
                  tick="right"
                  label={`Who can ask: ${props.privacy.label}`}
                  triggerClass="composer-tool"
                  groups={props.privacy.menu}
                  trigger={
                    <>
                      <PrivacyShield />
                      <span className="composer-tool-label">{props.privacy.label}</span>
                    </>
                  }
                />
              )}
              {props.privacy && !props.privacy.menu && (
                <button
                  type="button"
                  className="composer-tool"
                  aria-label={`Who can ask: ${props.privacy.label}`}
                  data-tip={`Who can ask: ${props.privacy.label}`}
                  onClick={props.privacy.onOpen}
                >
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M12 3l6.4 2.6L21 12l-2.6 6.4L12 21l-6.4-2.6L3 12l2.6-6.4Z" />
                    <path d="m9 12 2 2 4-4" />
                  </svg>
                  <span className="composer-tool-label">{props.privacy.label}</span>
                </button>
              )}
            </>
          )}
          {!props.modes && enabled("dictation") && <DictateButton text={text} onText={setText} onProblem={setNote} />}
          {text.length > 16_000 && (
            <span className="composer-count">
              {text.length.toLocaleString()} / {MAX_CHARS.toLocaleString()}
            </span>
          )}
        </div>
        <div className="composer-send">
          {props.modes && enabled("dictation") && <DictateButton text={text} onText={setText} onProblem={setNote} />}
          {props.onStop &&
          (((props.locked || props.queueing) && !answersCard && !((queues || sendsWhileBusy) && text.trim())) ||
            (!text.trim() && !picks.length)) ? (
            <button
              type="button"
              className="send send-stop"
              onClick={props.onStop}
              aria-label="Stop"
              title="Stop this job"
            >
              <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
                <rect x="4" y="4" width="10" height="10" rx="2.5" fill="currentColor" />
              </svg>
            </button>
          ) : props.modes && enabled("talk") && !text.trim() && !picks.length ? (
            // Empty, the round button is Talk to the agent, in its accent; typing turns it into Send.
            <button
              type="button"
              className="send send-talk"
              style={{ "--talk": props.accent ?? CLAY } as CSSProperties}
              aria-label="Talk to my AI employee"
              title="Talking out loud isn't on the website yet"
              disabled
            >
              <TIcon name="wave" size={14} stroke={2} />
            </button>
          ) : (
            <>
              {/* Once there is text: how to add a new line (Shift+Enter), as the reference's, where its mic would be. */}
              {props.modes && text.trim() && (
                <span className="composer-hint">
                  <TIcon name="shiftKey" size={14} stroke={1.5} />
                  <TIcon name="enterKey" size={14} stroke={1.5} />
                  <span className="sr-only">Shift and Enter</span> to add a new line
                </span>
              )}
              {/* A circle, as the reference's: in the agent's colour while the box is empty, the ink one once there is text. */}
              <button
                type="submit"
                className={`send${!text.trim() && !picks.length ? " send-empty" : ""}`}
                style={{ "--talk": props.accent ?? CLAY } as CSSProperties}
                disabled={!ok || refusedFile}
                aria-label="Send"
              >
                <TIcon name="arrowUp" size={16} stroke={2} />
              </button>
            </>
          )}
        </div>
      </div>
      {queues && ready.length > 0 && (
        <ul className="composer-queue" aria-label="Messages waiting to go">
          <li className="composer-queued-hint">Files go once the reply is done.</li>
        </ul>
      )}
    </form>
  );
}

/** A file as a chip: a thumbnail (for an image you're about to send) or a file glyph, its name and
 * size, and while it's in the composer, its upload state, its refusal, or a remove button. */
export function AttachmentChip(props: {
  name: string;
  size: number;
  type: string;
  preview?: string;
  uploading?: boolean;
  error?: string;
  onRemove?: () => void;
  /** When given, the chip opens its file. */
  onOpen?: () => void;
}) {
  const image = props.type.startsWith("image/");
  const open = props.onOpen;
  return (
    <div className={`attach-chip${props.error ? " failed" : ""}${open ? " openable" : ""}`}>
      {open && <button type="button" className="attach-open" aria-label={`Open ${props.name}`} onClick={open} />}
      {props.preview ? <img className="attach-thumb" src={props.preview} alt="" /> : <FileGlyph image={image} />}
      <span className="attach-text">
        <span className="attach-name" title={props.name}>
          {props.name}
        </span>
        <span className="attach-detail" role={props.error ? "alert" : undefined}>
          {props.error ?? (props.uploading ? "Uploading…" : formatSize(props.size))}
        </span>
      </span>
      {props.onRemove && (
        <button type="button" className="attach-remove" aria-label={`Remove ${props.name}`} onClick={props.onRemove}>
          ×
        </button>
      )}
    </div>
  );
}

/** An image or a document, drawn in the icon set's line weight. */
function FileGlyph({ image }: { image: boolean }) {
  return (
    <svg
      className="attach-glyph"
      width="18"
      height="18"
      viewBox="0 0 18 18"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {image ? (
        <>
          <rect x="2.5" y="3.5" width="13" height="11" rx="2.5" />
          <path d="M3.5 12.5 7 9l2.5 2.5L12 9l2.5 2.5" />
        </>
      ) : (
        <>
          <path d="M5 2.5h5.5L14 6v9.5H5z" />
          <path d="M10.5 2.5V6H14M7 9.5h4M7 12h4" />
        </>
      )}
    </svg>
  );
}

/** A segmented switch whose pill slides to the chosen option. */
export function Segmented<T extends string>(props: {
  id: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  label?: string;
  /** While a change is being saved: the steps can't be pressed and the group reads as busy. */
  disabled?: boolean;
}) {
  return (
    <div
      className="segmented"
      role="radiogroup"
      aria-label={props.label}
      aria-busy={props.disabled || undefined}
      style={props.disabled ? { opacity: 0.6 } : undefined}
    >
      {props.options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          disabled={props.disabled}
          aria-checked={o.value === props.value}
          className={o.value === props.value ? "on" : ""}
          onClick={() => props.onChange(o.value)}
        >
          {o.value === props.value && (
            <motion.span layoutId={`${props.id}-pill`} className="segmented-pill" transition={SPRING} />
          )}
          <span className="segmented-label">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

export function Avatar({ name, size = 28 }: { name: string; size?: number }) {
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.43 }} aria-hidden="true">
      {(name.trim()[0] ?? "?").toUpperCase()}
    </span>
  );
}

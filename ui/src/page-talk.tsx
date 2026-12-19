import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { TIcon } from "./glyphs";
import { AgentLogo, Button } from "./ui";
import "./page-talk.css";

// What every Settings page shares: your AI employee's photo with a line about the page in its own voice, one input to talk to the page, a
// short chat on the page itself, and the way a change is made: it waits for your yes, then the real control scrolls into view,
// moves, and lights up. The controls stay on the page as the record.

/** Your AI employee's photo and what is set right now, in its voice. */
export function PageSummary({ slug, children }: { slug: string; children: ReactNode }) {
  return (
    <div className="page-lede">
      <AgentLogo size={112} slug={slug} />
      <p>{children}</p>
    </div>
  );
}

/**
 * How making the changes went. Nothing (or "ok") means every change was saved. "failed" means none was, "partial" that some were,
 * and "stale" that what a change was based on had changed while you were talking, so nothing was touched and it is asked again.
 */
export type ApplyResult = void | "ok" | "failed" | "partial" | "stale";

/** The values a change was proposed against: only the keys it changes, as they were when you were shown it. */
export function seen<T extends object>(patch: Partial<T>, current: T): Partial<T> {
  const out: Partial<T> = {};
  for (const k of Object.keys(patch) as (keyof T)[]) out[k] = current[k];
  return out;
}

/** Whether those keys still hold what you were shown. */
export function unchanged<T extends object>(from: Partial<T>, current: T): boolean {
  return (Object.keys(from) as (keyof T)[]).every((k) => JSON.stringify(from[k]) === JSON.stringify(current[k]));
}

export interface PageReply<C> {
  text: string;
  /** Changes that wait for your yes. */
  proposal?: { changes: C[] };
}

interface Turn<C> {
  id: number;
  who: "you" | "pemble";
  text: string;
  /** What you said, for asking again when a proposal has gone stale. */
  said?: string;
  proposal?: { changes: C[] };
  answer?: "yes" | "no";
}

export function TalkToPage<C>(props: {
  /** Your AI employee's name, for the labels. */
  name: string;
  reply: (said: string) => PageReply<C>;
  /** Makes the changes on the page's own controls, one after another, so you can watch it happen. */
  apply: (changes: C[]) => Promise<ApplyResult>;
  /** Called once the changes are made and the answer is in, to bring the chat back into view. */
  onApplied?: () => void;
  /** The composer's look, replies as plain lines under it, and ordinary buttons for Yes and No. */
  plain?: boolean;
}) {
  const [text, setText] = useState("");
  const [turns, setTurns] = useState<Turn<C>[]>([]);
  const next = useRef(1);
  const end = useRef<HTMLDivElement>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const lastId = turns.at(-1)?.id;
  // biome-ignore lint/correctness/useExhaustiveDependencies: scroll the newest turn into view when one is added
  useEffect(() => {
    end.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  }, [lastId]);

  const add = (t: Omit<Turn<C>, "id">) => setTurns((s) => [...s, { ...t, id: next.current++ }]);

  const send = (e: FormEvent) => {
    e.preventDefault();
    const said = text.trim();
    if (!said) return;
    setText("");
    add({ who: "you", text: said });
    const r = props.reply(said);
    window.setTimeout(() => alive.current && add({ who: "pemble", text: r.text, proposal: r.proposal, said }), 350);
  };

  const answer = async (turn: Turn<C>, yes: boolean) => {
    setTurns((s) => s.map((t) => (t.id === turn.id ? { ...t, answer: yes ? "yes" : "no" } : t)));
    if (!yes) return add({ who: "pemble", text: "Okay, I'll leave it as it is." });
    let result: ApplyResult = "failed";
    try {
      result = await props.apply(turn.proposal?.changes ?? []);
    } catch {
      result = "failed";
    }
    if (!alive.current) return;
    if (result === "stale") {
      // What it was based on has changed: nothing was touched, so work it out again from how things are now.
      const again = turn.said ? props.reply(turn.said) : null;
      add({
        who: "pemble",
        text: `That changed while we were talking, so I haven't touched it. ${again?.text ?? "Tell me again what you'd like."}`,
        proposal: again?.proposal,
        said: turn.said,
      });
      return;
    }
    if (result === "failed") {
      add({ who: "pemble", text: "I couldn't make that change, so it's still how it was." });
      return;
    }
    if (result === "partial") {
      add({ who: "pemble", text: "I made some of those changes but not all of them. Have a look at the page." });
      window.setTimeout(() => alive.current && props.onApplied?.(), 150);
      return;
    }
    add({ who: "pemble", text: "Done. That's how it is now." });
    window.setTimeout(() => alive.current && props.onApplied?.(), 150);
  };

  return (
    <div className={`page-talk${props.plain ? " plain" : ""}`}>
      <form className="page-talk-input" onSubmit={send}>
        <input
          aria-label="Talk to me about this page"
          placeholder="Ask, or tell me what to change"
          value={text}
          maxLength={500}
          onChange={(e) => setText(e.target.value)}
        />
        <button type="submit" className="page-talk-send" aria-label="Send" disabled={!text.trim()}>
          <TIcon name="send" size={16} />
        </button>
      </form>
      {turns.length > 0 && (
        <div className="page-talk-chat" role="log" aria-label={`Talking with ${props.name}`}>
          <AnimatePresence initial={false}>
            {turns.map((t) => (
              <motion.div
                key={t.id}
                className="page-talk-turn"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18 }}
              >
                {props.plain ? (
                  <p className={`page-talk-line ${t.who}`}>
                    <span className="page-talk-who">{t.who === "you" ? "You" : props.name}</span>
                    {t.text}
                  </p>
                ) : (
                  <div className={`bubble-row${t.who === "you" ? " mine" : ""}`}>
                    <div className={`bubble${t.who === "you" ? " self" : ""}`}>{t.text}</div>
                  </div>
                )}
                {t.proposal && t.answer === undefined && (
                  <div className="page-talk-confirm" role="group" aria-label="Make this change?">
                    {props.plain ? (
                      <>
                        <button type="button" className="page-talk-yes" onClick={() => void answer(t, true)}>
                          Yes, do it
                        </button>
                        <button type="button" className="page-talk-no" onClick={() => void answer(t, false)}>
                          No
                        </button>
                      </>
                    ) : (
                      <>
                        <Button kind="primary" onClick={() => void answer(t, true)}>
                          Yes, do it
                        </Button>
                        <Button kind="text" onClick={() => void answer(t, false)}>
                          No
                        </Button>
                      </>
                    )}
                  </div>
                )}
              </motion.div>
            ))}
          </AnimatePresence>
          <div ref={end} />
        </div>
      )}
    </div>
  );
}

/** A control a change lands on: a row (by its `rowId`) or a group of rows (by its `data-group`). */
export interface Target {
  row?: string;
  group?: string;
}

/**
 * Making a change where you can see it: scroll to the control, change it, light it for a moment. Reduced motion skips the waits.
 * `change` runs one change; `lit` says which row or group is lit now.
 */
export function useVisibleChange() {
  const reduce = useReducedMotion();
  const [lit, setLit] = useState<Target>({});
  const last = useRef<Target>({});
  const wait = (ms: number) => new Promise((r) => window.setTimeout(r, reduce ? 0 : ms));
  const find = (target: Target) =>
    document.querySelector(target.row ? `[data-row="${target.row}"]` : `[data-group="${target.group}"]`);
  /** Makes one change where you can see it. False when it didn't go through (the control then stays as it was and isn't lit). */
  const change = async (target: Target, make: () => void | boolean | Promise<unknown>): Promise<boolean> => {
    last.current = target;
    find(target)?.scrollIntoView?.({ behavior: reduce ? "auto" : "smooth", block: "center" });
    await wait(600);
    let ok = true;
    try {
      ok = (await make()) !== false;
    } catch {
      ok = false;
    }
    if (!ok) return false;
    setLit(target);
    await wait(1100);
    setLit({});
    return true;
  };
  /** Back to the chat once the changes are made. */
  const back = () =>
    document.querySelector(".page-talk")?.scrollIntoView?.({ behavior: reduce ? "auto" : "smooth", block: "center" });
  /** Back to the last change once the chat has added its answer, which can push the page down. */
  const settle = () => find(last.current)?.scrollIntoView?.({ behavior: reduce ? "auto" : "smooth", block: "center" });
  return { lit, change, back, settle };
}

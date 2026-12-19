import { useMutation, useQueries } from "./backend/react";
import { useMemo, useRef, useState } from "react";
import { api } from "./backend/api";
import { askConfirm, toast } from "./dialogs";
import { enabled } from "./features";
import { plainError } from "./request";
import { go } from "./router";
import { Switch } from "./settings-parts";
import { Button } from "./ui";
import "./group-chat.css";

// Group chats: one person's chat that others are added to (convex/threadMembers.ts). The people on a chat, adding and leaving, the
// creator's memory setting, the invitations waiting for you and the New group chat dialog. Everything here is hidden until the backend
// flag threads.people is on for the person: the functions refuse, and a refused query reads as "not a group chat".

export type Mode = "strict" | "balanced" | "auto";
export interface Person {
  userId: string;
  name: string | null;
  /** Set only for the chat's creator: this person is on one of their trusted lists. */
  trusted?: boolean;
}
export interface GroupView {
  creator: Person;
  members: Person[];
  invited: Person[];
  isCreator: boolean;
  autoShare: boolean;
  /** Only once the memory setting is on the server. */
  mode?: Mode;
}
export interface GroupInvite {
  threadId: string;
  title: string;
  from: Person;
}
interface MyTeam {
  teamId: string;
  name: string;
}
interface Teammate {
  userId: string;
  name: string | null;
  email: string | null;
}

export const MODES: { value: Mode; label: string; line: string }[] = [
  { value: "strict", label: "Strict", line: "AI employee answers without reading anyone's memory." },
  { value: "balanced", label: "Balanced", line: "AI employee reads only what everyone here already shares through a team." },
  {
    value: "auto",
    label: "Auto",
    line: "Balanced, plus ordinary work facts from whoever is asking, if they have allowed it.",
  },
];

const name = (p: Person) => p.name ?? "Someone";

/** The people on a chat: the view when this is a chat you may see the people of and the feature is on, null when it isn't, undefined while loading. */
export function useGroup(threadId: string): GroupView | null | undefined {
  const on = enabled("team");
  const asked = useMemo(
    () => (on ? { group: { query: api.threadMembers.members, args: { threadId: threadId as never } } } : NONE),
    [threadId, on],
  );
  const found = useQueries(asked) as Record<string, GroupView | Error | undefined>;
  if (!on) return null;
  const view = found.group;
  if (view === undefined) return undefined;
  return view instanceof Error ? null : view;
}

/** The invitations waiting for you. Null when group chats are off for you. */
export function useGroupInvites(): GroupInvite[] | null | undefined {
  const on = enabled("team");
  const found = useQueries(on ? INVITES : NONE) as Record<string, GroupInvite[] | Error | undefined>;
  if (!on) return null;
  const list = found.invites;
  if (list === undefined) return undefined;
  return Array.isArray(list) ? list : null;
}
const NONE: Record<string, never> = {};
const INVITES = { invites: { query: api.threadMembers.invites, args: {} } };
const MY_TEAMS = { teams: { query: api.teams.listMine, args: {} }, me: { query: api.users.me, args: {} } };

/** The people you share a team with, each once, without yourself or anyone in `skip`. Undefined while loading. */
export function useTeammates(skip: Set<string>): Teammate[] | undefined {
  const mine = useQueries(MY_TEAMS) as Record<string, MyTeam[] | { _id: string } | Error | undefined>;
  const teams = Array.isArray(mine.teams) ? mine.teams : undefined;
  const me = mine.me && !(mine.me instanceof Error) && !Array.isArray(mine.me) ? mine.me._id : undefined;
  const queries = useMemo(
    () =>
      Object.fromEntries(
        (teams ?? []).map((t) => [t.teamId, { query: api.teams.members, args: { teamId: t.teamId as never } }]),
      ),
    [teams],
  );
  const byTeam = useQueries(queries) as Record<string, Teammate[] | Error | undefined>;
  return useMemo(() => {
    // A team whose people can't be read is skipped, not waited on.
    if (!teams || me === undefined || teams.some((t) => byTeam[t.teamId] === undefined)) return undefined;
    const seen = new Map<string, Teammate>();
    for (const t of teams) {
      const people = byTeam[t.teamId];
      for (const m of Array.isArray(people) ? people : []) {
        if (m.userId === me || skip.has(m.userId) || !m.name) continue;
        seen.set(m.userId, m);
      }
    }
    return [...seen.values()];
  }, [teams, me, byTeam, skip]);
}

/** "You, Priya and Henry (invited) · Northwind sales can see this chat": one line for a group chat's people and teams. */
export function groupLine(readers: { kind: "user" | "team"; name: string; isYou: boolean }[], view: GroupView): string {
  const readNames = readers.filter((r) => r.kind === "user").map((r) => (r.isYou ? "You" : r.name));
  const names = [...readNames, ...view.invited.map((p) => `${name(p)} (invited)`)];
  const teams = readers.filter((r) => r.kind === "team").map((r) => r.name);
  const who =
    names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : (names[0] ?? "You");
  return teams.length > 0 ? `${who} · ${teams.join(", ")} can see this chat` : `${who} in this chat`;
}

/** The People section of the thread details card: who is in the chat, adding and leaving, and what AI employee may read. */
export function GroupPanel(props: { threadId: string; view: GroupView }) {
  const { threadId, view } = props;
  const add = useMutation(api.threadMembers.add);
  const remove = useMutation(api.threadMembers.remove);
  const leave = useMutation(api.threadMembers.leave);
  const setAutoShare = useMutation(api.threadMembers.setAutoShare);
  const setMode = useMutation(api.threadMembers.setMode);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const inChat = useMemo(
    () => new Set([view.creator, ...view.members, ...view.invited].map((p) => p.userId)),
    [view.creator, view.members, view.invited],
  );
  const teammates = useTeammates(inChat);

  async function run(go: () => Promise<unknown>, fallback: string) {
    setBusy(true);
    setProblem("");
    try {
      await go();
    } catch (err) {
      setProblem(plainError(err, fallback));
    } finally {
      setBusy(false);
    }
  }
  const askRemove = async (p: Person, invited: boolean) => {
    if (busy) return;
    setBusy(true);
    if (
      !(await askConfirm({
        title: invited ? `Withdraw the invitation to ${name(p)}?` : `Remove ${name(p)} from this chat?`,
        body: invited ? "They won't be able to join." : "They stop seeing it. You can add them again.",
        confirmLabel: invited ? "Withdraw" : "Remove",
        danger: true,
      }))
    ) {
      setBusy(false);
      return;
    }
    await run(() => remove({ threadId: threadId as never, userId: p.userId as never }), "That didn't work. Try again.");
  };
  const askToLeave = async () => {
    if (busy) return;
    setBusy(true);
    if (
      !(await askConfirm({
        title: "Leave this chat?",
        body: "You stop seeing it. The creator can add you again.",
        confirmLabel: "Leave",
        danger: true,
      }))
    ) {
      setBusy(false);
      return;
    }
    await run(async () => {
      await leave({ threadId: threadId as never });
      go({ name: "home" });
    }, "Couldn't leave the chat. Try again.");
  };

  return (
    <div className="group-panel">
      <ul className="group-list">
        <li className="group-row">
          <span>{name(view.creator)}</span>
          <span className="group-tag">Started this chat</span>
        </li>
        {view.members.map((p) => (
          <li className="group-row" key={p.userId}>
            <span>{name(p)}</span>
            {view.isCreator && p.trusted && <span className="group-tag">Trusted</span>}
            {view.isCreator && (
              <Button kind="text" label={`Remove ${name(p)}`} disabled={busy} onClick={() => void askRemove(p, false)}>
                Remove
              </Button>
            )}
          </li>
        ))}
        {view.invited.map((p) => (
          <li className="group-row" key={p.userId}>
            <span>{name(p)}</span>
            {p.trusted && <span className="group-tag">Trusted</span>}
            <span className="group-tag">Invited</span>
            <Button
              kind="text"
              label={`Withdraw the invitation to ${name(p)}`}
              disabled={busy}
              onClick={() => void askRemove(p, true)}
            >
              Withdraw
            </Button>
          </li>
        ))}
      </ul>

      {view.isCreator && (
        <>
          <h3 className="group-title">Add people</h3>
          {teammates === undefined ? (
            <p className="empty">Loading…</p>
          ) : teammates.length === 0 ? (
            <p className="group-note">Everyone you share a team with is already here.</p>
          ) : (
            <ul className="group-list">
              {teammates.map((m) => (
                <li className="group-row" key={m.userId}>
                  <span>{m.name}</span>
                  <Button
                    kind="glass"
                    label={`Add ${m.name}`}
                    disabled={busy}
                    onClick={() =>
                      void run(
                        () => add({ threadId: threadId as never, userId: m.userId as never }),
                        "Couldn't add them. Try again.",
                      )
                    }
                  >
                    Add
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {view.mode !== undefined && (
        <>
          <h3 className="group-title">What AI employee can read here</h3>
          <div className="group-modes" role="radiogroup" aria-label="What AI employee can read here">
            {MODES.map((m) => (
              <button
                key={m.value}
                type="button"
                role="radio"
                aria-checked={view.mode === m.value}
                aria-label={m.label}
                disabled={!view.isCreator || busy}
                className="group-mode"
                onClick={() =>
                  void run(
                    () => setMode({ threadId: threadId as never, mode: m.value }),
                    "That didn't save. Try again.",
                  )
                }
              >
                <span className="group-dot" aria-hidden="true" />
                <span className="group-mode-text">
                  <span className="group-mode-label">{m.label}</span>
                  <span className="group-note">{m.line}</span>
                </span>
              </button>
            ))}
          </div>
          {view.mode === "auto" && !view.isCreator && (
            <div className="group-row">
              <span>Let my AI employee share ordinary work facts here without asking</span>
              <Switch
                label="Let my AI employee share ordinary work facts here without asking"
                on={view.autoShare}
                disabled={busy}
                onChange={(on) =>
                  void run(() => setAutoShare({ threadId: threadId as never, on }), "That didn't save. Try again.")
                }
              />
            </div>
          )}
        </>
      )}

      {problem && <p className="problem-line">{problem}</p>}
      <div className="group-actions">
        {!view.isCreator && (
          <Button kind="text" disabled={busy} onClick={() => void askToLeave()}>
            Leave chat
          </Button>
        )}
      </div>
    </div>
  );
}

/** The chats you are invited to, in the sidebar marked "Invited". Opening one shows the invitation as a plain message with one Join link. */
export function GroupInvites() {
  const invites = useGroupInvites();
  const accept = useMutation(api.threadMembers.accept);
  const [openId, setOpenId] = useState<string | null>(null);
  const [problem, setProblem] = useState("");
  const [joining, setJoining] = useState(false);
  if (!invites || invites.length === 0) return null;
  const join = async (threadId: string) => {
    if (joining) return;
    setJoining(true);
    setProblem("");
    try {
      await accept({ threadId: threadId as never });
      go({ name: "job", id: threadId });
    } catch (err) {
      setProblem(plainError(err, "That didn't work. Try again."));
    } finally {
      setJoining(false);
    }
  };
  return (
    <section className="group-invites" aria-label="Group chat invitations">
      {invites.map((i) => (
        <div className="group-invite" key={i.threadId}>
          <button
            type="button"
            className="group-invite-row"
            aria-expanded={openId === i.threadId}
            onClick={() => setOpenId((o) => (o === i.threadId ? null : i.threadId))}
          >
            <span className="group-invite-title">{i.title}</span>
            <span className="group-tag">Invited</span>
          </button>
          {openId === i.threadId && (
            <p className="group-invite-message">
              {name(i.from)} invited you to the &lsquo;{i.title}&rsquo; group chat. Want to join?{" "}
              <button type="button" className="group-join" disabled={joining} onClick={() => void join(i.threadId)}>
                Join
              </button>
            </p>
          )}
        </div>
      ))}
      {problem && <p className="problem-line">{problem}</p>}
    </section>
  );
}

/** The New group chat dialog: a name, the people you share a team with, then Create. */
export function NewGroupChatDialog(props: { onClose: () => void }) {
  const create = useMutation(api.threads.create);
  const add = useMutation(api.threadMembers.add);
  const none = useMemo(() => new Set<string>(), []);
  const teammates = useTeammates(none);
  const [title, setTitle] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const [problem, setProblem] = useState("");
  const flip = (id: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (sending.current || !title.trim() || picked.size === 0) return;
    sending.current = true;
    setBusy(true);
    setProblem("");
    try {
      const id = (await create({ title: title.trim() })) as unknown as string;
      let missed = 0;
      for (const userId of picked) {
        try {
          await add({ threadId: id as never, userId: userId as never });
        } catch {
          missed += 1;
        }
      }
      if (missed > 0)
        toast(`${missed} ${missed === 1 ? "person" : "people"} couldn't be added. Add them from the chat.`);
      go({ name: "job", id });
      setBusy(false);
      props.onClose();
    } catch (err) {
      setProblem(plainError(err, "Couldn't start the group chat. Try again."));
      setBusy(false);
    } finally {
      sending.current = false;
    }
  }
  return (
    <div className="app-scrim">
      <form
        role="dialog"
        aria-modal="true"
        aria-label="New group chat"
        className="app-dialog group-new"
        onSubmit={(e) => void submit(e)}
        onKeyDown={(e) => e.key === "Escape" && !busy && props.onClose()}
      >
        <h2 className="app-dialog-title">New group chat</h2>
        <label className="app-dialog-field">
          <span className="app-dialog-label">Name</span>
          <input value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} aria-label="Name" />
        </label>
        <div className="group-field">
          <span className="app-dialog-label">Who is in it</span>
          {teammates === undefined ? (
            <p className="empty">Loading…</p>
          ) : teammates.length === 0 ? (
            <p className="group-note">You share no team with anyone yet. Join or start a team first.</p>
          ) : (
            <ul className="group-list group-pick">
              {teammates.map((m) => (
                <li key={m.userId}>
                  <label className="group-row">
                    <input
                      type="checkbox"
                      checked={picked.has(m.userId)}
                      onChange={() => flip(m.userId)}
                      aria-label={`Add ${m.name}`}
                    />
                    <span>{m.name}</span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </div>
        {problem && <p className="problem-line">{problem}</p>}
        <div className="app-dialog-actions">
          <button type="button" className="app-dialog-cancel" onClick={props.onClose}>
            Cancel
          </button>
          <button type="submit" className="app-dialog-confirm" disabled={busy || !title.trim() || picked.size === 0}>
            Create
          </button>
        </div>
      </form>
    </div>
  );
}

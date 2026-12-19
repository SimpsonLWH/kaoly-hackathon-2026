import { ConvexProvider } from "../backend/react";
import { useEffect, useState } from "react";
import { AGENT } from "../data/adapt";
import { fakeConvex } from "../data/fake-convex";
import { ThreadDataProvider } from "../data/thread-source";
import { switchOnHere } from "../features";
import { NewGroupChatDialog } from "../group-chat";
import { InboxBellContext } from "../inbox-source";
import { Threads } from "../threads";
import { fixtureDay, mockFixture, str } from "./fixture";
import { AppFrame } from "./shell";
import { ASH_THREAD_DATA } from "./thread-data";

// The group-chat mock renames the open chat, so the screens say "Launch plan" and not the morning brief.
const LAUNCH = "Launch plan";
const LAUNCH_DATA: typeof ASH_THREAD_DATA = {
  ...ASH_THREAD_DATA,
  useThreadHome: (q) => {
    const home = ASH_THREAD_DATA.useThreadHome(q);
    if (!home) return home;
    return {
      ...home,
      threads: home.threads.map((t) => (t.id === "t-morning" ? { ...t, title: LAUNCH } : t)),
    };
  },
  useThreadSession: (id) => {
    const r = ASH_THREAD_DATA.useThreadSession(id);
    return r.session && id === "t-morning" ? { ...r, session: { ...r.session, text: LAUNCH } } : r;
  },
};

// The thread screen as App mounts it: the real Rail (in AppFrame) and the real Threads page, which holds the sidebar and
// the open thread's Job. Only the data comes from Ash's fixtures, through ThreadDataProvider.
// ?audience=alone|team|reader shows the "who can see this chat" line (the real component, fed from fixtures).
// ?group=creator|member|invite|plain shows a group chat: the people line and panel, the creator's memory setting, or an invitation.
/** A mirror fixture for the header people (mock/fixture.ts): { title?, me, members?, invited?, team?: { name, people },
 *  messages?: [{ author: "me" | "agent", text, at: "YYYY-MM-DD" }], working?: true, workingFrom?, workingUntil? }, names only; "me" is the thread's creator. With messages,
 *  the thread holds only those (no waiting card) and the message bar's reactions are on. With working, the agent is
 *  still on its reply (the typing tab shows); with workingFrom and workingUntil (ms after the page loads), only then. Read once per page. */
export type PeopleFixture = {
  title: string | null;
  messages: { author: "me" | "agent"; text: string; at: number }[] | null;
  working: boolean | { from: number; until: number };
  me: string;
  members: string[];
  invited: string[];
  team: { name: string; people: string[] } | null;
};
export function peopleFixture(value: unknown): PeopleFixture | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  const names = (x: unknown) => (Array.isArray(x) ? x.filter((n): n is string => typeof n === "string") : []);
  const t = v.team && typeof v.team === "object" ? (v.team as Record<string, unknown>) : null;
  return {
    title: typeof v.title === "string" ? v.title : null,
    messages: Array.isArray(v.messages)
      ? v.messages
          .filter((m): m is Record<string, unknown> => !!m && typeof m === "object")
          .map((m) => ({
            author: m.author === "me" ? ("me" as const) : ("agent" as const),
            text: str(m.text),
            at: fixtureDay(m.at) ?? Date.UTC(2026, 9, 25, 12),
          }))
      : null,
    working:
      typeof v.workingFrom === "number"
        ? { from: v.workingFrom, until: typeof v.workingUntil === "number" ? v.workingUntil : Number.POSITIVE_INFINITY }
        : v.working === true,
    me: str(v.me, "Ash Thapa"),
    members: names(v.members),
    invited: names(v.invited),
    team: t ? { name: str(t.name, "Team"), people: names(t.people) } : null,
  };
}

function fixtureFake(f: PeopleFixture) {
  const person = (i: number, name: string) => ({ userId: `f${i}`, name });
  const me = person(0, f.me);
  const members = f.members.map((n, i) => person(i + 1, n));
  const invited = f.invited.map((n, i) => person(i + 100, n));
  const team = (f.team?.people ?? []).map((n, i) => person(i + 200, n));
  const fake = fakeConvex({
    // A fixture with messages has no reactions yet: an empty list, so the message bar offers them.
    "reactions:forThread": () => [],
    "threadMembers:members": () => ({
      creator: me,
      members,
      invited,
      isCreator: true,
      autoShare: false,
      mode: "balanced",
    }),
    "threadMembers:invites": () => [],
    "threads:audience": () => ({
      readers: [{ id: "f0", kind: "user", name: f.me, isYou: true, isOwner: true }],
      version: 1,
      canChange: true,
    }),
    "users:me": () => ({ _id: "f0", name: f.me, email: "me@example.invalid" }),
    "teams:listMine": () => (f.team ? [{ teamId: "ft", name: f.team.name, role: "owner" }] : []),
    "teams:members": () => [
      { userId: "f0", name: f.me, email: "me@example.invalid", role: "owner" },
      ...team.map((p) => ({ ...p, email: `${p.userId}@example.invalid`, role: "member" })),
    ],
  });
  (fake.client as unknown as { mutation: () => Promise<null> }).mutation = () => Promise.resolve(null);
  return fake;
}

function audienceFake(kind: string, group?: string | null) {
  const person = (userId: string, name: string) => ({ userId, name });
  const ash = person("u1", "Ash Thapa");
  const priya = person("u2", "Priya Raman");
  const henry = person("u3", "Henry Cole");
  const asCreator = group === "creator";
  const view =
    group === "creator" || group === "member"
      ? {
          creator: asCreator ? ash : priya,
          members: asCreator ? [priya] : [ash, henry],
          invited: asCreator ? [henry] : [],
          isCreator: asCreator,
          autoShare: false,
          mode: asCreator ? "balanced" : "auto",
        }
      : null;
  const you = { id: "u1", kind: "user", name: "Ash Thapa", isYou: true, isOwner: true };
  const readers =
    kind === "team"
      ? [
          you,
          { id: "u2", kind: "user", name: "Priya Raman", isYou: false, isOwner: false },
          { id: "t1", kind: "team", name: "Northwind sales", isYou: false, isOwner: false },
        ]
      : kind === "reader"
        ? [
            { id: "u2", kind: "user", name: "Priya Raman", isYou: false, isOwner: true },
            { ...you, isOwner: false },
          ]
        : [you];
  const fake = fakeConvex({
    "threadMembers:members": () => view ?? new Error("You're not allowed to do that."),
    "threadMembers:invites": () =>
      group === "invite" ? [{ threadId: "t-morning", title: "Launch plan", from: priya }] : [],
    "threads:audience": () => ({ readers, version: 1, canChange: kind !== "reader" }),
    "users:me": () => ({ _id: "u1", name: "Ash Thapa", email: "ash@acme.example" }),
    "teams:listMine": () => [{ teamId: "t1", name: "Northwind sales", role: "owner" }],
    "teams:members": () => [
      { userId: "u1", name: "Ash Thapa", email: "ash@acme.example", role: "owner" },
      { userId: "u2", name: "Priya Raman", email: "priya@acme.example", role: "member" },
      { userId: "u3", name: "Henry Cole", email: "henry@acme.example", role: "member" },
    ],
  });
  (fake.client as unknown as { mutation: () => Promise<null> }).mutation = () => Promise.resolve(null);
  return fake;
}

export function ThreadMock({ id = "t-morning" }: { id?: string }) {
  const query = new URLSearchParams(location.search);
  const audience = query.get("audience");
  const group = query.get("group");
  // &fixture=local|<json>: the header people (and the title) mirror a reference shot.
  const people = peopleFixture(mockFixture(query));
  if (people?.messages) switchOnHere("reactions");
  const page = (
    <>
      <ThreadMockBody
        id={id}
        group={people ? "creator" : group}
        title={people?.title ?? null}
        messages={people?.messages ?? null}
        working={people?.working ?? false}
      />
      {group === "new" && <NewGroupChatDialog onClose={() => undefined} />}
    </>
  );
  if (people) return <ConvexProvider client={fixtureFake(people).client}>{page}</ConvexProvider>;
  return audience || group ? (
    <ConvexProvider client={audienceFake(audience ?? "team", group).client}>{page}</ConvexProvider>
  ) : (
    page
  );
}

function titled(
  title: string,
  messages: PeopleFixture["messages"] = null,
  working: PeopleFixture["working"] = false,
): typeof ASH_THREAD_DATA {
  return {
    ...ASH_THREAD_DATA,
    ...(messages
      ? {
          useThreadApprovals: (threadId: string) =>
            threadId === "t-morning" ? [] : ASH_THREAD_DATA.useThreadApprovals(threadId),
        }
      : {}),
    useThreadHome: (q) => {
      const home = ASH_THREAD_DATA.useThreadHome(q);
      if (!home) return home;
      return { ...home, threads: home.threads.map((t) => (t.id === "t-morning" ? { ...t, title } : t)) };
    },
    useThreadSession: (sid) => {
      const r = ASH_THREAD_DATA.useThreadSession(sid);
      const on = useWorking(working);
      if (!r.session || sid !== "t-morning") return r;
      const shown = messages
        ? messages.map((m, i) => ({
            id: `fx-${i + 1}`,
            // The agent's lines carry the agent's own handle, so they show as the agent's (its mascot and name), as the reference's.
            author: m.author === "me" ? "ash" : AGENT,
            kind: "said" as const,
            text: m.text,
            at: m.at,
          }))
        : r.session.messages;
      return {
        ...r,
        session: {
          ...r.session,
          text: title,
          messages: shown,
          ...(on && { status: "working" }),
        } as typeof r.session,
      };
    },
  };
}

const LOADED = performance.now();
/** Whether the mock's agent is on a reply now: always, never, or only inside a window of time after the page loaded. */
function useWorking(working: PeopleFixture["working"]): boolean {
  const window = typeof working === "object" ? working : null;
  const at = () => performance.now() - LOADED;
  const inside = () => (window ? at() >= window.from && at() < window.until : working === true);
  const [on, setOn] = useState(inside);
  useEffect(() => {
    if (!window) return;
    const timers = [window.from, window.until]
      .filter((t) => Number.isFinite(t) && t > at())
      .map((t) => setTimeout(() => setOn(inside()), t - at()));
    return () => timers.forEach(clearTimeout);
  }, []);
  return on;
}

function ThreadMockBody({
  id,
  group,
  title,
  messages = null,
  working = false,
}: {
  id: string;
  group?: string | null;
  title?: string | null;
  messages?: PeopleFixture["messages"];
  working?: PeopleFixture["working"];
}) {
  const [data] = useState(() =>
    title
      ? titled(title, messages, working)
      : group && group !== "new" && group !== "invite"
        ? LAUNCH_DATA
        : ASH_THREAD_DATA,
  );
  return (
    <ThreadDataProvider value={data}>
      <InboxBellContext.Provider value={{ waiting: 3, answerable: 3, unread: 1, onApproveAll: () => undefined }}>
        <AppFrame>
          <div className="page-frame">
            <Threads id={new URLSearchParams(location.search).get("list") ? undefined : id} />
          </div>
        </AppFrame>
      </InboxBellContext.Provider>
    </ThreadDataProvider>
  );
}

import { useState } from "react";
import { type ApprovalGroup, bulkable, groupApprovals } from "../approvals-model";
import type { ApprovalCardData } from "../data/approvals";
import { ThreadDataProvider, type ThreadDataSource } from "../data/thread-source";
import { askConfirm, DialogHost } from "../dialogs";
import { firstTab, type InboxRow, type InboxTab, unreadCount } from "../inbox-model";
import { InboxBellContext } from "../inbox-source";
import { InboxView } from "../inbox-view";
import { Threads } from "../threads";
import { fixtureDay, mockFixture, str } from "./fixture";
import { AppFrame } from "./shell";
import { ASH_THREAD_DATA } from "./thread-data";

// The Inbox in the live app's frame: the real rail with its bell, and the real page over sample rows and sample approval
// cards. Nothing is sent. ?mock=inbox is the page; &tab=needs|notifications|history picks the tab; &pick=1 ticks two cards;
// &empty=1 is nothing yet; &open=<id> opens a notification; &fixture=local|<json> mirrors a reference shot (mock/fixture.ts).

const NOW = Date.UTC(2026, 10, 2, 9, 30);
const min = 60_000;
const hr = 60 * min;

export const DECIDED: InboxRow[] = [
  {
    id: "approval:d1",
    kind: "other",
    title: "Reply to Sam about the lab group",
    body: "Thursday works for the group. See you at 6.",
    trigger: null,
    quoted: true,
    status: "acted",
    at: NOW - 3 * 3_600_000,
    label: "Approved",
  },
  {
    id: "approval:d2",
    kind: "other",
    title: "Create the event Monday brief",
    body: "Monday, 8:00 am",
    trigger: null,
    status: "acted",
    at: NOW - 26 * 3_600_000,
    label: "Rejected",
  },
];

export const SAMPLE: InboxRow[] = [
  {
    id: "1",
    kind: "brief",
    title: "Morning, Ash",
    body: "Three things wait for your go. Nothing has gone out.",
    trigger: "Your 8:00 brief",
    status: "unread",
    at: NOW - 12 * min,
  },
  {
    id: "2",
    kind: "calendar",
    title: "Thursday clashes",
    body: "Dmitri's shift is 6 to 10pm on Thursday. Hana's study group is 6 to 8pm the same evening.",
    trigger: "Two events overlap",
    status: "unread",
    at: NOW - 55 * min,
  },
  {
    id: "3",
    kind: "reminder",
    title: "Lab report due Thursday",
    body: "Dr Sorensen's rubric is attached. The write-up block is Wednesday, 6 to 8pm.",
    trigger: "Your reminder",
    status: "read",
    at: NOW - 90 * min,
  },
  {
    id: "4",
    kind: "mail",
    title: "Mum's voice note",
    body: "How's the practical going? Are you eating?",
    trigger: "Sunday",
    quoted: true,
    status: "read",
    at: NOW - 16 * hr,
  },
];

export const field = (key: string, value: string) => ({
  path: [{ key, fingerprint: `${key.slice(0, 2)}${value.length}` }],
  type: "string" as const,
  value,
  fingerprint: `f${value.length}`,
});

// The reason a card shows, as the app reads it from what came in. Reading is the product's own line ("This came up while reading").
const reading = (context: string) => ({ kind: "reading" as const, context, suspicious: false });

export function card(
  id: string,
  title: string,
  context: string,
  fields: ReturnType<typeof field>[],
  more: object = {},
): ApprovalCardData {
  return {
    _id: id,
    runId: `run-${id}`,
    threadId: `thread-${id}`,
    tool: "send",
    title,
    input: {},
    fields,
    notSent: true,
    canAlwaysAllow: false,
    agentKey: "default",
    why: reading(context),
    flags: [],
    subagent: false,
    bundleId: null,
    expiresAt: Date.now() + 86_400_000,
    ...more,
  } as unknown as ApprovalCardData;
}

export const CARDS: ApprovalCardData[] = [
  card("a1", "Reply to Dmitri about the shift swap", "Dmitri asked on Sunday night. He needs an answer by noon.", [
    field("to", "Dmitri <dmitri@spokeandsprocket.example>"),
    field("subject", "Thursday shift"),
    field("body", "Hi Dmitri, yes, I can take your Thursday 6 to 10pm shift."),
  ]),
  card(
    "a2",
    "Reply to Mrs Pathak about the boiler",
    "Your landlord wrote that the engineer is coming sometime Friday morning.",
    [
      field("to", "Mrs Pathak <gwen.pathak@cobblers-row.example>"),
      field("subject", "Boiler visit on Friday"),
      field("body", "Hi Mrs Pathak, could the engineer come between 8 and 12 on Friday? I'll be in."),
    ],
  ),
  card(
    "a3",
    "Reply to Hana about the study group",
    "Clash: Dmitri's shift is 6 to 10pm the same evening, so you can't do both.",
    [
      field("to", "Hana <hana@library-room-three.example>"),
      field("subject", "Clashes with Dmitri's shift"),
      field("body", "Hi Hana, I can come to the study group on Thursday at 6."),
    ],
  ),
];

// &ref=1: the three rows the approved reference shows, for a side-by-side at the same content.
const OCT_25 = Date.UTC(2026, 9, 25);
const REF_ROWS: InboxRow[] = [
  {
    id: "r1",
    kind: "other",
    title: "Your first suggestions are ready",
    body: "Visit For You to see a few things AI employee can help you with.",
    trigger: null,
    status: "unread",
    at: OCT_25,
  },
  {
    id: "r2",
    kind: "other",
    title: "Your wiki is ready",
    body: "Explore what AI employee has learned about you, your work, and your people.",
    trigger: null,
    status: "unread",
    at: OCT_25,
  },
  {
    id: "r3",
    kind: "other",
    title: "How did you hear about Kaoly?",
    body: "Answer a quick question and earn 500 credits",
    trigger: null,
    status: "unread",
    mailId: "m-ref",
    at: OCT_25,
  },
];

export type FixtureThread = { title: string; messages: { author: "agent" | "me"; text: string; at: number }[] };
export type InboxFixture = {
  rows: InboxRow[];
  cards: ApprovalCardData[];
  banner: string | null;
  thread: FixtureThread | null;
};

const list = (value: unknown): Record<string, unknown>[] =>
  Array.isArray(value) ? value.filter((v): v is Record<string, unknown> => !!v && typeof v === "object") : [];

/** A mirror fixture for this screen: { banner?, rows: [{ title, body, date, status?, mail?, question? }],
 *  cards: [{ title, context, to, subject, body }], thread?: { title, messages: [{ author: agent|me, text, at }] } }.
 *  The thread, when there is one, is open on the right, as the reference's home is its main thread. */
export function inboxFixture(value: unknown): InboxFixture | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  const rows = list(v.rows).map(
    (r, i): InboxRow => ({
      id: `f${i + 1}`,
      kind: "other",
      title: str(r.title),
      body: str(r.body),
      trigger: null,
      status: r.status === "read" ? "read" : "unread",
      at: fixtureDay(r.date) ?? OCT_25,
      ...(r.mail ? { mailId: `m-f${i + 1}` } : {}),
      ...(r.question ? { question: true } : {}),
    }),
  );
  const cards = list(v.cards).map((c, i) =>
    card(`f${i + 1}`, str(c.title), str(c.context), [
      field("to", str(c.to)),
      field("subject", str(c.subject)),
      field("body", str(c.body)),
    ]),
  );
  const t = v.thread && typeof v.thread === "object" ? (v.thread as Record<string, unknown>) : null;
  const thread: FixtureThread | null = t
    ? {
        title: str(t.title, "Main thread"),
        messages: list(t.messages).map((m) => ({
          author: m.author === "me" ? "me" : "agent",
          text: str(m.text),
          at: fixtureDay(m.at) ?? OCT_25,
        })),
      }
    : null;
  return { rows, cards, banner: typeof v.banner === "string" ? v.banner : null, thread };
}

// The main thread of Ash's sample data: a fixture thread replaces its title and messages.
const MAIN = "t-morning";

// The thread list's data with the main thread's last line (the agent card's line) and, from a fixture thread, its title and
// messages replaced, so the screen reads as the reference's.
function withFixture(banner: string | null, thread: FixtureThread | null): ThreadDataSource {
  if (banner === null && thread === null) return ASH_THREAD_DATA;
  return {
    ...ASH_THREAD_DATA,
    useThreadHome: (query) => {
      const home = ASH_THREAD_DATA.useThreadHome(query);
      if (!home) return home;
      return {
        ...home,
        threads: home.threads.map((t) =>
          t.id === home.main
            ? { ...t, ...(banner !== null ? { preview: banner } : {}), ...(thread ? { title: thread.title } : {}) }
            : t,
        ),
      };
    },
    // The fixture thread is only its messages: no waiting card of the sample's.
    useThreadApprovals: (threadId) => {
      const cards = ASH_THREAD_DATA.useThreadApprovals(threadId);
      return thread && threadId === MAIN ? [] : cards;
    },
    useThreadSession: (id) => {
      const r = ASH_THREAD_DATA.useThreadSession(id);
      if (!thread || id !== MAIN || !r.session) return r;
      const session = {
        ...r.session,
        text: thread.title,
        messages: thread.messages.map((m, i) => ({
          id: `fx-${i + 1}`,
          author: m.author === "me" ? "ash" : "pip",
          kind: "said",
          text: m.text,
          at: m.at,
        })),
      } as typeof r.session;
      return { ...r, session };
    },
  };
}

export function InboxMock({ params }: { params: URLSearchParams }) {
  const empty = params.get("empty") === "1";
  const refRows = params.get("ref") === "1";
  const [fixture] = useState(() => inboxFixture(mockFixture(params)));
  const [rows, setRows] = useState<InboxRow[]>(fixture?.rows ?? (empty ? [] : refRows ? REF_ROWS : SAMPLE));
  const only = params.get("only");
  const [cards, setCards] = useState<ApprovalCardData[]>(
    fixture?.cards ?? (empty || refRows ? [] : only ? CARDS.filter((c) => c._id === only) : CARDS),
  );
  const [data] = useState(() => withFixture(fixture?.banner ?? null, fixture?.thread ?? null));
  const [chosen, setChosen] = useState<InboxTab | null>((params.get("tab") as InboxTab | null) ?? null);
  const [selected, setSelected] = useState<ReadonlySet<string>>(
    new Set(params.get("pick") === "1" ? ["a1", "a2"] : []),
  );
  const groups = groupApprovals(cards);
  const drop = (group: ApprovalGroup) =>
    setCards((cur) => cur.filter((c) => !group.cards.some((g) => g._id === c._id)));
  const patch = (id: string, status: InboxRow["status"]) =>
    setRows((cur) => cur.map((r) => (r.id === id ? { ...r, status } : r)));
  const noop = () => undefined;
  return (
    <ThreadDataProvider value={data}>
      <InboxBellContext.Provider
        value={{
          waiting: groups.length,
          answerable: bulkable(groups).length,
          unread: unreadCount(rows),
          onApproveAll: noop,
        }}
      >
        <AppFrame>
          <DialogHost />
          <div className="page-frame">
            <Threads
              id={fixture?.thread ? MAIN : undefined}
              inbox={
                <InboxView
                  tab={chosen ?? firstTab()}
                  onTab={setChosen}
                  rows={rows}
                  now={NOW}
                  onRead={(id) => patch(id, "read")}
                  onReadAll={() =>
                    setRows((cur) => cur.map((r) => (r.status === "unread" ? { ...r, status: "read" } : r)))
                  }
                  onDismiss={(id) => patch(id, "dismissed")}
                  onDismissAll={noop}
                  onDismissAllCards={noop}
                  decided={DECIDED}
                  onContinue={noop}
                  onSnooze={noop}
                  onOpenMail={noop}
                  onBack={noop}
                  onAllowAll={() =>
                    void askConfirm({
                      title: `Allow all ${bulkable(groups).length} waiting actions?`,
                      body: "Each one runs once. Your settings stay as they are.",
                      confirmLabel: "Allow all",
                    })
                  }
                  onRejectAll={noop}
                  onSettings={noop}
                  onExit={noop}
                  needs={{
                    initiallyOpen: (params.get("open") ?? "").split(",").filter(Boolean),
                    agent: "Kaoly",
                    groups,
                    busy: {},
                    selected,
                    onSelect: (id, on) =>
                      setSelected((cur) => {
                        const next = new Set(cur);
                        if (on) next.add(id);
                        else next.delete(id);
                        return next;
                      }),
                    onSelectAll: (on) => setSelected(on ? new Set(bulkable(groups).map((g) => g.id)) : new Set()),
                    onDecide: drop,
                    onAlwaysAllow: noop,
                    onDecideSelected: () => {
                      for (const g of groups) if (selected.has(g.id)) drop(g);
                      setSelected(new Set());
                    },
                    onSnooze: drop,
                    onDismissCard: drop,
                    onOpenThread: noop,
                  }}
                />
              }
            />
          </div>
        </AppFrame>
      </InboxBellContext.Provider>
    </ThreadDataProvider>
  );
}

// The five pieces the court scene shows. Each quote is copied word for word from the memo it names
// (data/context-en/documents/), with its line numbers; web/app/api/court/state/pieces.test.ts checks each one.

export type MemoQuote = { text: string; doc: "procedure" | "codir"; line: number };

export type Piece = {
  n: 1 | 2 | 3 | 4 | 5;
  title: string;
  quotes: MemoQuote[];
  facts: string[]; // fact ids from the court evidence ledger (web/lib/court/evidence.ts)
  answer: string;
  href: string;
  linkLabel: string;
};

export const MEMO_NAME = { procedure: "CEO memo, 15 October 2026", codir: "Board minutes, 19 November 2026" } as const;

export const PIECES: Piece[] = [
  {
    n: 1,
    title: "Return to break-even",
    quotes: [
      { text: "to be credible, this plan must show a return to break-even, i.e., roughly €1M better net result per year", doc: "codir", line: 8 },
    ],
    facts: ["scenario_1_32m"],
    answer: "Every approved quote and invoice lands on the home screen, counted in euros.",
    href: "/",
    linkLabel: "See it working",
  },
  {
    n: 2,
    title: "Cash early",
    quotes: [
      { text: "Roughly €1M per year better on the bottom line, and cash generated as early as the first half.", doc: "procedure", line: 19 },
    ],
    facts: ["six_days"],
    answer: "6 days: the median wait for a quote. 34 drafts were never sent. Pick one, and Tom works it for a person to check.",
    href: "/quotes/waiting",
    linkLabel: "See it working",
  },
  {
    n: 3,
    title: "No hiring, no firing, no temps",
    quotes: [
      { text: "No hiring, no replacing departing employees, no additional temp workers without her approval.", doc: "procedure", line: 12 },
      { text: "Without layoffs: that is my commitment.", doc: "procedure", line: 19 },
    ],
    facts: ["visits_547"],
    answer: "4 software roles join the org chart. Headcount unchanged.",
    href: "/team/org",
    linkLabel: "See it working",
  },
  {
    n: 4,
    title: "No investment over €10k without approval",
    quotes: [{ text: "No investment above €10k without her approval.", doc: "procedure", line: 13 }],
    facts: [],
    answer: "€250/month per software subscription. €9,000/year for three, under the €10k figure.",
    href: "/team/org",
    linkLabel: "See it working",
  },
  {
    n: 5,
    title: "Stop losing the money we already earn",
    quotes: [{ text: "We will therefore have to stop losing the money we already earn.", doc: "procedure", line: 20 }],
    facts: ["dv26_01439", "overdue_1_94m", "parts_43_15"],
    answer: "€1.94M is already billed and overdue. The billing chaser chases it, and a person approves each message.",
    href: "/job/thread_billing",
    linkLabel: "See it working",
  },
];

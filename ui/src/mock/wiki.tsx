import { type ReactNode, useState } from "react";
import { TIcon } from "../glyphs";
import { Section, type SubNavItem } from "../shell";
import { Avatar } from "../ui";
import { AGENT_EMAIL, ME, PEOPLE } from "./data";
import { AppFrame } from "./shell";

// The wiki, in the live app's frame: the real rail and the real sub-nav column (Section), with the
// wiki's own article classes (wiki.css) and the real Prose renderer. Four sample pages.

export const WIKI_PAGES = ["overview", "person", "project", "map"] as const;
export type WikiPage = (typeof WIKI_PAGES)[number];

const link = (page: string) => `?mock=wiki&page=${page}`;

function navFor(current: WikiPage): SubNavItem[] {
  const go = (page: string) => () => {
    location.href = link(page);
  };
  return [
    { label: "Overview", on: current === "overview", onClick: go("overview") },
    { label: "Recent updates", indent: true, on: false, onClick: go("overview") },
    { label: "Goals", on: false, onClick: go("overview") },
    { label: "Projects", on: current === "project", onClick: go("project") },
    { label: "Northwind renewal", indent: true, on: current === "project", onClick: go("project") },
    { label: "Profile", on: false, onClick: go("overview") },
    { label: "Notes", on: false, onClick: go("overview") },
    { label: "People", on: current === "person" || current === "map", onClick: go("person") },
    { label: "Priya Shah", indent: true, on: current === "person", onClick: go("person") },
    { label: "Jun Park", indent: true, on: false, onClick: go("person") },
    { label: "Map", on: current === "map", onClick: go("map") },
  ];
}

function Chat() {
  return (
    <button type="button" className="wiki-chat-btn" aria-label="Ask about your story">
      <TIcon name="chat" size={16} />
      Chat
    </button>
  );
}

function Frame({ page, children }: { page: WikiPage; children: ReactNode }) {
  return (
    <AppFrame>
      <Section
        title="Your story"
        nav={navFor(page)}
        right={
          <>
            <button type="button" className="wiki-chat-btn" aria-label="Search your story">
              <TIcon name="search" size={16} />
              Search
            </button>
            <Chat />
          </>
        }
      >
        <div className="wiki-page">{children}</div>
      </Section>
    </AppFrame>
  );
}

export function WikiMock({ page }: { page: string | null }) {
  const current: WikiPage = (WIKI_PAGES as readonly string[]).includes(page ?? "") ? (page as WikiPage) : "overview";
  return (
    <Frame page={current}>
      {current === "overview" && <Overview />}
      {current === "person" && <Person />}
      {current === "project" && <Project />}
      {current === "map" && <MapPage />}
    </Frame>
  );
}

function Overview() {
  return (
    <article className="wiki-article">
      <h1 className="wiki-title">Overview</h1>
      <p className="wiki-lede">The start of {ME.first}'s story.</p>
      <section className="wiki-recent-box" aria-label="Recent updates">
        <div className="wiki-recent-head">
          <h2>Recent updates</h2>
          <button type="button" className="text-action">
            View all updates →
          </button>
        </div>
        <ul>
          <li>
            <time>Oct 28</time> Started a page for Priya Shah from six weeks of renewal threads.
          </li>
          <li>
            <time>Oct 28</time> Tracked the Northwind renewal as an active project, due 14 November.
          </li>
          <li>
            <time>Oct 28</time> Added Tom Reid and Sam Lee from calendar invites and their meeting cadence.
          </li>
        </ul>
      </section>
      <div className="wiki-top">
        <div className="wiki-main">
          <section className="wiki-section">
            <div className="wiki-section-head">
              <h2>Overview</h2>
              <div className="wiki-actions">
                <button type="button" className="text-action">
                  Edit
                </button>
                <button type="button" className="text-action">
                  Edit by asking
                </button>
              </div>
            </div>
            <CitedProse
              text={`This is the story of **${ME.first}**. It fills in as Pemblo reads your mail and calendar, and every claim links to where it came from.\n\n- The people pages hold what is known about the people you work with. Priya Shah is the most active.\n- The project pages hold the work in flight, starting with the Northwind renewal.\n- The map shows how it all connects, with you at the centre.`}
            />
          </section>
        </div>
        <aside className="wiki-infobox" aria-label="Facts">
          <dl>
            <div>
              <dt>Name</dt>
              <dd>{ME.name}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{ME.email}</dd>
            </div>
            <div>
              <dt>Pemble's email</dt>
              <dd>{AGENT_EMAIL}</dd>
            </div>
            <div>
              <dt>Saved notes</dt>
              <dd>4</dd>
            </div>
            <div>
              <dt>People pages</dt>
              <dd>{PEOPLE.length}</dd>
            </div>
          </dl>
        </aside>
      </div>
    </article>
  );
}

function Person() {
  return (
    <article className="wiki-article">
      <h1 className="wiki-title">Priya Shah</h1>
      <p className="wiki-lede">Sales lead at Northwind</p>
      <div className="wiki-top">
        <div className="wiki-main">
          <Block heading="Contact">
            <CitedProse
              text={
                "- Email: priya.shah@northwind.example\n- Company: Northwind\n- Role: Sales lead, owns the renewal on their side"
              }
            />
          </Block>
          <Block heading="Who they are">
            <CitedProse
              text={
                "- Runs the Northwind renewal on their side and is the first to reply on it. [1]\n- Has worked with you since the spring pilot, and copies you on pricing changes. [2]"
              }
            />
          </Block>
          <Block heading="Your relationship">
            <CitedProse
              text={
                "- Most active contact in your mail this quarter, with 24 threads. [2]\n- A standing Tuesday call with you is in your calendar. [3]"
              }
            />
          </Block>
          <Block heading="Recent">
            <CitedProse text={"- Sent the renewal order form on 26 October, asking for a reply by Friday. [1]"} />
          </Block>
          <Block heading="Open threads">
            <CitedProse text={"- Waiting on your seat count before the renewal can go out. [1]"} />
          </Block>
          <Block heading="Communication style">
            <CitedProse
              text={
                "Short, polite and quick. Likes the number first and the reasons after. Replies within the working day."
              }
            />
          </Block>
          <Block heading="Uncertainties">
            <CitedProse
              text={
                "- Not sure whether she still reports to Jun Park. Her signature says sales lead, and no recent email says otherwise."
              }
            />
          </Block>
          <div className="wiki-section">
            <div className="wiki-section-head">
              <h2>Claims and citations</h2>
            </div>
            <table className="wiki-claims">
              <thead>
                <tr>
                  <th>Claim</th>
                  <th>Confidence</th>
                  <th>Observed at</th>
                  <th>Source</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Owns the Northwind renewal</td>
                  <td>High</td>
                  <td>Oct 26, 2026, 4:10 PM</td>
                  <td>Email: Renewal order form</td>
                </tr>
                <tr>
                  <td>Standing Tuesday call with you</td>
                  <td>High</td>
                  <td>Oct 28, 2026, 9:02 AM</td>
                  <td>Calendar: Priya / Pemblo</td>
                </tr>
                <tr>
                  <td>Asked for a reply by Friday</td>
                  <td>Medium</td>
                  <td>Oct 26, 2026, 4:10 PM</td>
                  <td>Email: Renewal order form</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <aside className="wiki-infobox" aria-label="Person">
          <div className="wiki-person-card">
            <Avatar name="Priya Shah" size={96} />
            <div className="wiki-person-name">Priya Shah</div>
            <button type="button" className="t-primary-btn">
              Invite to Pemblo
            </button>
            <button type="button" className="button button-glass">
              Add as trusted contact
            </button>
          </div>
        </aside>
      </div>
    </article>
  );
}

function Project() {
  return (
    <article className="wiki-article">
      <h1 className="wiki-title">Northwind renewal</h1>
      <p className="wiki-lede">Renewal of the Northwind contract, due 14 November</p>
      <div className="wiki-top">
        <div className="wiki-main">
          <Block heading="Summary">
            <CitedProse
              text={
                "Northwind is renewing for another year at the agreed seat count. The order form is out, and the seat count is the only thing blocking the signature. [1]"
              }
            />
          </Block>
          <Block heading="Status">
            <CitedProse
              text={"- Active. Order form sent on 26 October. [1]\n- Waiting on you for the seat count. [2]"}
            />
          </Block>
          <Block heading="People">
            <CitedProse
              text={"- Priya Shah, Northwind, owns the renewal on their side\n- Jun Park, Northwind, copied on pricing"}
            />
          </Block>
          <Block heading="Open questions">
            <CitedProse text={"- Does Northwind want the annual or the quarterly invoice?"} />
          </Block>
        </div>
        <aside className="wiki-infobox" aria-label="Facts">
          <dl>
            <div>
              <dt>Status</dt>
              <dd>Active</dd>
            </div>
            <div>
              <dt>Due</dt>
              <dd>14 November 2026</dd>
            </div>
            <div>
              <dt>Owner</dt>
              <dd>{ME.name}</dd>
            </div>
            <div>
              <dt>Main contact</dt>
              <dd>Priya Shah</dd>
            </div>
          </dl>
        </aside>
      </div>
    </article>
  );
}

function Block({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <section className="wiki-section">
      <div className="wiki-section-head">
        <h2>{heading}</h2>
        <div className="wiki-actions">
          <button type="button" className="text-action">
            Edit
          </button>
          <button type="button" className="text-action">
            Edit by asking
          </button>
        </div>
      </div>
      {children}
    </section>
  );
}

const NODES: { id: string; label: string; sub: string; x: number; y: number; kind: "you" | "person" | "project" }[] = [
  { id: "you", label: "You", sub: "Pemblo", x: 500, y: 300, kind: "you" },
  { id: "priya", label: "Priya Shah", sub: "Sales lead", x: 230, y: 170, kind: "person" },
  { id: "jun", label: "Jun Park", sub: "Northwind", x: 220, y: 440, kind: "person" },
  { id: "tom", label: "Tom Reid", sub: "Investor", x: 790, y: 150, kind: "person" },
  { id: "sam", label: "Sam Lee", sub: "Design", x: 800, y: 460, kind: "person" },
  { id: "renewal", label: "Northwind renewal", sub: "Active", x: 380, y: 80, kind: "project" },
  { id: "raise", label: "Seed round prep", sub: "Planned", x: 660, y: 560, kind: "project" },
];

const EDGES: [string, string][] = [
  ["you", "priya"],
  ["you", "jun"],
  ["you", "tom"],
  ["you", "sam"],
  ["you", "renewal"],
  ["you", "raise"],
  ["priya", "renewal"],
  ["jun", "renewal"],
  ["tom", "raise"],
  ["sam", "raise"],
];

const DETAILS: Record<string, { title: string; rows: [string, string][] }> = {
  you: {
    title: "You",
    rows: [
      ["Pemblo", "The centre of the map. Everything here connects to you."],
      ["Pages", "4 people, 2 active projects"],
    ],
  },
  priya: {
    title: "Priya Shah",
    rows: [
      ["Role", "Sales lead at Northwind, owns the renewal on their side"],
      ["Threads", "24 this quarter"],
      ["Next", "Standing Tuesday call"],
    ],
  },
  jun: {
    title: "Jun Park",
    rows: [
      ["Role", "Northwind, copied on pricing and the order form"],
      ["Threads", "11 this quarter"],
    ],
  },
  tom: {
    title: "Tom Reid",
    rows: [
      ["Role", "Investor, monthly check-in on the first Monday"],
      ["Threads", "6 this quarter"],
      ["Next", "Meeting in 3 days"],
    ],
  },
  sam: {
    title: "Sam Lee",
    rows: [
      ["Role", "Design, reviews designs with you on Thursdays"],
      ["Threads", "18 this quarter"],
    ],
  },
  renewal: {
    title: "Northwind renewal",
    rows: [
      ["Status", "Active, due 14 November"],
      ["Owner", "Priya Shah"],
      ["Waiting on", "Your seat count"],
    ],
  },
  raise: {
    title: "Seed round prep",
    rows: [
      ["Status", "Planned, no date set yet"],
      ["People", "Tom Reid, Sam Lee"],
    ],
  },
};

function MapPage() {
  const [selected, setSelected] = useState("priya");
  const detail = DETAILS[selected] ?? (DETAILS.you as (typeof DETAILS)[string]);
  const pos = (id: string) => NODES.find((n) => n.id === id) as (typeof NODES)[number];
  return (
    <article className="wiki-article">
      <h1 className="wiki-title">Map</h1>
      <p className="wiki-lede">The people and projects in your story, and how they connect.</p>
      <div className="wiki-top">
        <div className="wiki-main">
          <div className="mock-map">
            <svg
              viewBox="0 0 1000 640"
              preserveAspectRatio="xMidYMid meet"
              role="img"
              aria-label="Map of people and projects"
            >
              {EDGES.map(([a, b]) => (
                <line key={a + b} className="edge" x1={pos(a).x} y1={pos(a).y} x2={pos(b).x} y2={pos(b).y} />
              ))}
              {NODES.map((n) => (
                <g
                  key={n.id}
                  className={`node${n.kind === "you" ? " you" : ""}${selected === n.id ? " on" : ""}`}
                  onClick={() => setSelected(n.id)}
                  role="button"
                  tabIndex={0}
                  aria-label={n.label}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") setSelected(n.id);
                  }}
                >
                  <circle cx={n.x} cy={n.y} r={n.kind === "you" ? 46 : 36} />
                  <text x={n.x} y={n.y - 2} textAnchor="middle">
                    {n.label}
                  </text>
                  <text className="sub" x={n.x} y={n.y + 16} textAnchor="middle">
                    {n.sub}
                  </text>
                </g>
              ))}
            </svg>
          </div>
        </div>
        <aside className="wiki-infobox" aria-label="Selected">
          <h2 className="mock-map-title">{detail.title}</h2>
          <dl>
            {detail.rows.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </aside>
      </div>
    </article>
  );
}

// Text for a wiki section: "- " lines are a list, [n] is a small superscript link to source n, **x** is
// bold, and an email is a link in the app's text-accent colour. Prose itself cannot take those.
function inlineCited(line: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\[(\d+)\]|\*\*([^*]+)\*\*|([\w.+-]+@[\w-]+\.[\w.]+)/g;
  let last = 0;
  let key = 0;
  for (let m = re.exec(line); m; m = re.exec(line)) {
    if (m.index > last) out.push(line.slice(last, m.index));
    if (m[1])
      out.push(
        <sup key={key++} className="mock-cite">
          <a href="#sources" aria-label={`Source ${m[1]}`}>
            {m[1]}
          </a>
        </sup>,
      );
    else if (m[2]) out.push(<strong key={key++}>{m[2]}</strong>);
    else
      out.push(
        <a key={key++} className="mock-link" href={`mailto:${m[3]}`}>
          {m[3]}
        </a>,
      );
    last = m.index + m[0].length;
  }
  if (last < line.length) out.push(line.slice(last));
  return out;
}

export function CitedProse({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  const flush = () => {
    if (list.length) {
      blocks.push(
        <ul key={`ul-${blocks.length}`}>
          {list.map((l, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: bullets of one static text block; the text can repeat, so position is the identity
            <li key={i}>{inlineCited(l)}</li>
          ))}
        </ul>,
      );
      list = [];
    }
  };
  for (const raw of text.split("\n")) {
    if (!raw.trim()) continue;
    if (/^\s*- /.test(raw)) list.push(raw.replace(/^\s*- /, ""));
    else {
      flush();
      blocks.push(<p key={`p-${blocks.length}`}>{inlineCited(raw)}</p>);
    }
  }
  flush();
  return <div className="mock-prose">{blocks}</div>;
}

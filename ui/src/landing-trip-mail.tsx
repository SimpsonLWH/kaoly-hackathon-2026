// The inbox tab, laid out like Gmail on desktop: a top bar with the search field, a left rail with Compose and the labels,
// the toolbar, the Primary/Promotions/Social/Updates tabs, the rows, and the right side panel. Opening the e-ticket shows the
// reading view: subject, sender row and the ticket. Every name, address and subject here is invented; nothing is sent.

import type { TripPage } from "./landing-trip-data";
import { AIRLINE, CARD, EMAIL, NAME, REF } from "./landing-trip-data";

const ROWS = [
  {
    from: AIRLINE,
    subject: `Your e-ticket: London ⇄ Lisbon, 12–15 Nov · ref ${REF}`,
    snippet: "",
    time: "9:14 AM",
    unread: true,
    star: false,
  },
  {
    from: "Park Dental",
    subject: "Appointment reminder",
    snippet: "Tomorrow at 9:00, see you then",
    time: "8:02 AM",
    unread: false,
    star: false,
  },
  {
    from: "Joss",
    subject: "Lisbon plan 🎂",
    snippet: "Pastéis first, then the tram. Bring a jumper",
    time: "Yesterday",
    unread: true,
    star: true,
  },
  {
    from: "Monzo",
    subject: "Your monthly summary",
    snippet: "October at a glance: you spent less on eating out",
    time: "Mon",
    unread: false,
    star: false,
  },
  {
    from: "The Weekly Byte",
    subject: "Compilers, caching and a new database",
    snippet: "This week: how modern compilers",
    time: "Sun",
    unread: false,
    star: false,
  },
  {
    from: "Hana",
    subject: "Sunday lunch?",
    snippet: "Are you free after the market?",
    time: "Sat",
    unread: false,
    star: false,
  },
  {
    from: "Spotify",
    subject: "Your Discover Weekly is ready",
    snippet: "New music picked for you",
    time: "Fri",
    unread: false,
    star: false,
  },
  {
    from: "Mrs Pathak",
    subject: "Parcel for you",
    snippet: "It's in the back, I signed for it",
    time: "Thu",
    unread: false,
    star: false,
  },
];

const GRID = ["a", "b", "c", "d", "e", "f", "g", "h", "i"];

const RAIL = [
  { id: "inbox", label: "Inbox", count: "1", on: true },
  { id: "starred", label: "Starred" },
  { id: "snoozed", label: "Snoozed" },
  { id: "sent", label: "Sent" },
  { id: "drafts", label: "Drafts" },
  { id: "purchases", label: "Purchases" },
  { id: "travel", label: "Travel" },
  { id: "more", label: "More" },
];

function Icon({ d }: { d: string }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={d} fill="currentColor" />
    </svg>
  );
}

const ICON = {
  menu: "M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z",
  search:
    "M15.5 14h-.8l-.3-.3A6.5 6.5 0 1 0 9.5 16a6.5 6.5 0 0 0 4.2-1.6l.3.3v.8l5 5 1.5-1.5-5-5zm-6 0a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z",
  refresh:
    "M17.65 6.35A7.96 7.96 0 0 0 12 4a8 8 0 1 0 7.73 10h-2.08A6 6 0 1 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z",
  back: "M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z",
  check: "M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2z",
  left: "M15.41 7.41 14 6l-6 6 6 6 1.41-1.41L10.83 12z",
  right: "M10 6 8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z",
  more: "M12 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm0 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm0 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4z",
  star: "M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z",
  starOff:
    "M22 9.24l-7.19-.62L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21 12 17.27 18.18 21l-1.63-7.03L22 9.24zM12 15.4l-3.76 2.27 1-4.28-3.32-2.88 4.38-.38L12 6.1l1.71 4.04 4.38.38-3.32 2.88 1 4.28L12 15.4z",
  arrowDown: "M7 10l5 5 5-5z",
  edit: "M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z",
  plus: "M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z",
};

function Top() {
  return (
    <header className="lp-trip-gtop">
      <span className="lp-trip-gicon">
        <Icon d={ICON.menu} />
      </span>
      <span className="lp-trip-glogo" aria-hidden="true">
        <svg width="36" height="27" viewBox="0 0 40 30" role="img">
          <title>Gmail</title>
          <path d="M3 9v16h6V15l11 8 11-8v10h6V9l-17 12z" fill="#4285f4" />
          <path d="M3 9l17 12 17-12v-2L20 19 3 7z" fill="#ea4335" />
        </svg>
        <b>Gmail</b>
      </span>
      <div className="lp-trip-gsearch">
        <span className="lp-trip-gsearch-ico">
          <Icon d={ICON.search} />
        </span>
        <span className="lp-trip-gsearch-text">Search mail</span>
        <span className="lp-trip-gsearch-filter" aria-hidden="true">
          <Icon d="M10 18h4v-2h-4v2zM3 6v2h18V6H3zm3 7h12v-2H6v2z" />
        </span>
      </div>
      <span className="lp-trip-gicon lp-trip-gicon-help" aria-hidden="true">
        ?
      </span>
      <span className="lp-trip-gicon" aria-hidden="true">
        <Icon d="M19.14 12.94c.04-.3.06-.61.06-.94s-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.49.49 0 0 0-.59-.22l-2.39.96a7.03 7.03 0 0 0-1.62-.94l-.36-2.54a.48.48 0 0 0-.48-.41h-3.84a.48.48 0 0 0-.47.41l-.36 2.54c-.59.24-1.13.56-1.62.94l-2.39-.96a.49.49 0 0 0-.59.22L2.74 8.87a.48.48 0 0 0 .12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32a.49.49 0 0 0-.12-.61l-2.01-1.58zM12 15.6a3.6 3.6 0 1 1 0-7.2 3.6 3.6 0 0 1 0 7.2z" />
      </span>
      <span className="lp-trip-gapps" aria-hidden="true">
        {GRID.map((g) => (
          <i key={g} />
        ))}
      </span>
      <span className="lp-trip-gavatar" aria-hidden="true">
        A
      </span>
    </header>
  );
}

function Rail() {
  return (
    <aside className="lp-trip-grail">
      <button type="button" className="lp-trip-gcompose" tabIndex={-1}>
        <Icon d={ICON.edit} />
        <span>Compose</span>
      </button>
      <nav aria-label="Mail folders">
        {RAIL.map((r) => (
          <span key={r.id} className={`lp-trip-gnav${r.on ? " is-on" : ""}`}>
            <span>{r.label}</span>
            {r.count && <b>{r.count}</b>}
          </span>
        ))}
      </nav>
      <div className="lp-trip-glabels">
        <span>Labels</span>
        <Icon d={ICON.plus} />
      </div>
    </aside>
  );
}

function Side() {
  return (
    <aside className="lp-trip-gside" aria-hidden="true">
      <span>
        <i className="is-cal" />
      </span>
      <span>
        <i className="is-keep" />
      </span>
      <span>
        <i className="is-tasks" />
      </span>
      <span>
        <i className="is-contacts" />
      </span>
      <span className="lp-trip-gside-add">
        <Icon d={ICON.plus} />
      </span>
    </aside>
  );
}

function Inbox({ page }: { page: TripPage }) {
  return (
    <div className="lp-trip-gmain">
      <div className="lp-trip-gtoolbar">
        <span className="lp-trip-gcheck">
          <span className="lp-trip-gbox" />
          <Icon d={ICON.arrowDown} />
        </span>
        <span className="lp-trip-gicon">
          <Icon d={ICON.refresh} />
        </span>
        <span className="lp-trip-gicon">
          <Icon d="M12 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm0 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm0 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4z" />
        </span>
        <span className="lp-trip-grange">1–50 of 1,284</span>
        <span className="lp-trip-gicon">
          <Icon d={ICON.left} />
        </span>
        <span className="lp-trip-gicon">
          <Icon d={ICON.right} />
        </span>
      </div>
      <div className="lp-trip-gtabs" role="tablist">
        <span className="is-on">Primary</span>
        <span>
          Promotions <em className="is-green">3 new</em>
        </span>
        <span>Social</span>
        <span>
          Updates <em className="is-orange">2 new</em>
        </span>
      </div>
      <ul className="lp-trip-glist">
        {ROWS.map((r) => (
          <li
            key={r.subject}
            className={`lp-trip-grow${r.unread ? " is-unread" : ""}${r.unread && page.stage > 0 && r.from === AIRLINE ? " is-new" : ""}`}
            data-cursor={r.from === AIRLINE ? "mail-row" : undefined}
          >
            <span className="lp-trip-gcheck">
              <span className="lp-trip-gbox" />
            </span>
            <span className={`lp-trip-gstar${r.star ? " is-on" : ""}`}>
              <Icon d={r.star ? ICON.star : ICON.starOff} />
            </span>
            <span className="lp-trip-gfrom">{r.from}</span>
            <span className="lp-trip-gline">
              <span className="lp-trip-gsubj">{r.subject}</span>
              {r.snippet && <span className="lp-trip-gsnip"> - {r.snippet}</span>}
            </span>
            <span className="lp-trip-gtime">{r.time}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Reading() {
  return (
    <div className="lp-trip-gmain lp-trip-greading">
      <div className="lp-trip-gtoolbar">
        <span className="lp-trip-gicon">
          <Icon d={ICON.back} />
        </span>
        <span className="lp-trip-gicon">
          <Icon d={ICON.check} />
        </span>
        <span className="lp-trip-grange" />
      </div>
      <div className="lp-trip-gsubject">
        <h3>Your e-ticket: London ⇄ Lisbon, 12–15 Nov</h3>
        <span className="lp-trip-glabel">Inbox</span>
      </div>
      <div className="lp-trip-gsender">
        <span className="lp-trip-gsenderavatar" aria-hidden="true">
          A
        </span>
        <div>
          <strong>
            {AIRLINE} <small>&lt;tickets@aerolume.example&gt;</small>
          </strong>
          <small>{`to me · 9:14 AM`}</small>
        </div>
      </div>
      <div className="lp-trip-ticket">
        <p className="lp-trip-kicker">E-ticket</p>
        <h3>{`Your trip to Lisbon, ${REF}`}</h3>
        <table className="lp-trip-facts">
          <tbody>
            <tr>
              <th scope="row">Passenger</th>
              <td>{NAME}</td>
            </tr>
            <tr>
              <th scope="row">Out</th>
              <td>Thu 12 Nov · 07:10 LHR → LIS</td>
            </tr>
            <tr>
              <th scope="row">Back</th>
              <td>Sun 15 Nov · 18:40 LIS → LHR</td>
            </tr>
            <tr>
              <th scope="row">Seat</th>
              <td>14A (both ways)</td>
            </tr>
            <tr>
              <th scope="row">Bags</th>
              <td>1 cabin bag</td>
            </tr>
            <tr>
              <th scope="row">Paid</th>
              <td>{`£138.00 · ${CARD}`}</td>
            </tr>
          </tbody>
        </table>
        <div className="lp-trip-barcode" aria-hidden="true" />
        <p className="lp-trip-muted">{`Sent to ${EMAIL}. Show this at the gate.`}</p>
      </div>
    </div>
  );
}

export function TripMailView({ page }: { page: TripPage }) {
  return (
    <div className="lp-trip-gmail-app">
      <Top />
      <div className="lp-trip-gbody">
        <Rail />
        {page.mail ? <Reading /> : <Inbox page={page} />}
        <Side />
      </div>
    </div>
  );
}

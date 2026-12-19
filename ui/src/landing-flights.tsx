// A search page for flights, laid out the way a modern flight search does: a round-trip form with From and To, the dates, a
// price calendar, filters, and a list of flights with the times, duration, stops and price. Built here from scratch: no Google
// logo files, and the title is plain text.

import type { TripPage } from "./landing-trip-data";
import { AIRLINE, BACK_DAY, FARE_TEXT, OUT_DAY } from "./landing-trip-data";

type Flight = {
  id: string;
  dep: string;
  arr: string;
  dur: string;
  stops: string;
  carrier: string;
  price: number;
  nonstop: boolean;
  early: boolean;
};

const OUT_FLIGHTS: Flight[] = [
  {
    id: "opt-1405",
    dep: "14:05",
    arr: "17:20",
    dur: "3 hr 15 min",
    stops: "1 stop",
    carrier: "Tagus Air",
    price: 120,
    nonstop: false,
    early: false,
  },
  {
    id: "opt-0710",
    dep: "07:10",
    arr: "10:20",
    dur: "3 hr 10 min",
    stops: "Nonstop",
    carrier: "Northwind Air",
    price: 138,
    nonstop: true,
    early: true,
  },
  {
    id: "opt-0915",
    dep: "09:15",
    arr: "12:30",
    dur: "3 hr 15 min",
    stops: "Nonstop",
    carrier: "Tagus Air",
    price: 149,
    nonstop: true,
    early: true,
  },
  {
    id: "opt-1140",
    dep: "11:40",
    arr: "14:50",
    dur: "3 hr 10 min",
    stops: "Nonstop",
    carrier: "Northwind Air",
    price: 171,
    nonstop: true,
    early: true,
  },
  {
    id: "opt-1855",
    dep: "18:55",
    arr: "22:05",
    dur: "3 hr 10 min",
    stops: "Nonstop",
    carrier: "Northwind Air",
    price: 190,
    nonstop: true,
    early: false,
  },
];
const BACK_FLIGHTS: Flight[] = [
  {
    id: "ret-1840",
    dep: "18:40",
    arr: "21:55",
    dur: "3 hr 15 min",
    stops: "Nonstop",
    carrier: "Northwind Air",
    price: 138,
    nonstop: true,
    early: false,
  },
  {
    id: "ret-1115",
    dep: "11:15",
    arr: "14:30",
    dur: "3 hr 15 min",
    stops: "Nonstop",
    carrier: "Tagus Air",
    price: 146,
    nonstop: true,
    early: true,
  },
];

// November 2026 starts on a Sunday: Monday-first, six blanks before the 1st. Prices sit under the days.
const PRICES: Record<number, string> = {
  9: "£142",
  10: "£151",
  11: "£149",
  12: "£138",
  13: "£159",
  14: "£163",
  15: "£138",
  16: "£145",
  17: "£176",
  19: "£210",
};
const DOW = [
  { id: "mon", t: "M" },
  { id: "tue", t: "T" },
  { id: "wed", t: "W" },
  { id: "thu", t: "T" },
  { id: "fri", t: "F" },
  { id: "sat", t: "S" },
  { id: "sun", t: "S" },
];
const BLANKS = ["lead-1", "lead-2", "lead-3", "lead-4", "lead-5", "lead-6"];

function Month({
  title,
  days,
  blanks,
  picks,
}: {
  title: string;
  days: number[];
  blanks: number;
  picks: { out: boolean; back: boolean };
}) {
  return (
    <div className="lp-trip-month">
      <h4>{title}</h4>
      <div className="lp-trip-cal">
        {DOW.map((d) => (
          <span key={d.id} className="lp-trip-dow">
            {d.t}
          </span>
        ))}
        {BLANKS.slice(0, blanks).map((b) => (
          <span key={b} />
        ))}
        {days.map((n) => {
          const start = picks.out && n === 12;
          const end = picks.back && n === 15;
          const inside = picks.out && picks.back && n > 12 && n < 15;
          const cls = [
            "lp-trip-day",
            start || end ? "is-on" : "",
            start && picks.back ? "is-start" : "",
            end ? "is-end" : "",
            inside ? "is-range" : "",
          ]
            .filter(Boolean)
            .join(" ");
          const price = PRICES[n];
          const cheap = price ? Number(price.slice(1)) <= 142 : false;
          return (
            <button key={n} type="button" className={cls} data-cursor={`day-${n}`}>
              <span className="lp-trip-daynum">{n}</span>
              {price && <small className={cheap ? "is-cheap" : undefined}>{price}</small>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function FlightRow({ f, hot, page, onPick }: { f: Flight; hot: string | null; page: TripPage; onPick: boolean }) {
  return (
    <li className={`lp-trip-flight${hot === f.id ? " is-hot" : ""}`} data-cursor={onPick ? f.id : undefined}>
      <span className="lp-trip-logo" style={{ background: f.nonstop ? "#1f5fbf" : "#8a8f98" }} aria-hidden="true">
        {f.carrier.slice(0, 1)}
      </span>
      <div className="lp-trip-times">
        <span>{f.dep}</span>
        <span>–</span>
        <span>{f.arr}</span>
      </div>
      <div className="lp-trip-carrier">
        <span>{f.carrier}</span>
        <small>{page.from ? `${page.from.split(",")[0]} – ${page.to.split(",")[0]}` : ""}</small>
      </div>
      <div className="lp-trip-dur">
        <span>{f.dur}</span>
        <small>{f.id.startsWith("ret") ? "LIS–LHR" : "LHR–LIS"}</small>
      </div>
      <div className="lp-trip-stops">{f.stops}</div>
      <div className="lp-trip-co2">{f.nonstop ? "137 kg CO2e" : "162 kg CO2e"}</div>
      <div className={`lp-trip-price${f.price === 138 ? " is-low" : ""}`}>
        {`£${f.price}`}
        <small>round trip</small>
      </div>
    </li>
  );
}

function GfIcon({ d }: { d: string }) {
  return (
    <svg className="lp-gf-icon" viewBox="0 0 24 24" width={20} height={20} aria-hidden="true">
      <path d={d} fill="currentColor" />
    </svg>
  );
}
function Caret() {
  return (
    <svg className="lp-gf-caret" viewBox="0 0 24 24" width={20} height={20} aria-hidden="true">
      <path d="M7 10l5 5 5-5z" fill="currentColor" />
    </svg>
  );
}

// The apps grid in the top bar: nine dots.
const GF_DOTS = ["d1", "d2", "d3", "d4", "d5", "d6", "d7", "d8", "d9"];

export function FlightsView({ page, hot }: { page: TripPage; hot: string | null }) {
  // The top three, so the list fits in the window.
  const outList = OUT_FLIGHTS.filter((f) => !page.filters || (f.nonstop && f.early))
    .sort((a, b) => a.price - b.price)
    .slice(0, 3);
  return (
    <div className="lp-trip-flights">
      <header className="lp-gf-bar">
        <span className="lp-gf-menu" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="lp-gf-brand" role="img" aria-label="Google">
          <b>G</b>
          <b>o</b>
          <b>o</b>
          <b>g</b>
          <b>l</b>
          <b>e</b>
        </span>
        <nav className="lp-gf-navs" aria-label="Google Flights">
          <span>
            <GfIcon d="M15.5 14h-.8l-.3-.3A6.5 6.5 0 1 0 9.5 16a6.5 6.5 0 0 0 4.2-1.6l.3.3v.8l5 5 1.5-1.5-5-5zm-6 0a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z" />
            Explore
          </span>
          <span className="is-on">
            <GfIcon d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z" />
            Flights
          </span>
          <span>
            <GfIcon d="M7 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm12-6h-8v7H3V5H1v15h2v-3h18v3h2v-9a4 4 0 0 0-4-4z" />
            Hotels
          </span>
          <span>
            <GfIcon d="M12 3 2 12h3v8h5v-6h4v6h5v-8h3L12 3z" />
            Holiday rentals
          </span>
        </nav>
        <span className="lp-gf-tools" aria-hidden="true">
          <GfIcon d="M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM2 13h2v-2H2v2zm18 0h2v-2h-2v2zM11 2v2h2V2h-2zm0 18v2h2v-2h-2z" />
          <span className="lp-gf-apps">
            {GF_DOTS.map((d) => (
              <i key={d} />
            ))}
          </span>
          <span className="lp-gf-avatar">A</span>
        </span>
      </header>
      {!page.results && (
        <div className="lp-gf-hero" aria-hidden="true">
          <svg className="lp-gf-art" viewBox="0 0 1100 240" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
            <path
              d="M0 240 L140 120 L230 190 L380 70 L520 200 L640 110 L760 190 L900 60 L1100 220 L1100 240Z"
              fill="#e8eaed"
            />
            <path
              d="M0 240 L90 170 L200 215 L330 140 L470 230 L600 160 L720 225 L860 150 L1000 215 L1100 180 L1100 240Z"
              fill="#dadce0"
            />
            <path d="M0 240 L160 205 L320 232 L520 196 L700 236 L880 204 L1100 230 L1100 240Z" fill="#c4c7c5" />
            <path
              d="M790 70 l26 -6 l6 -12 l4 2 l-3 9 l18 -4 l3 -5 l3 1 l-2 6 l-3 7 l-3 1 l-2 -4 l-18 4 l5 8 l-4 2 l-9 -10 l-24 6z"
              fill="#9aa0a6"
            />
          </svg>
          <h1 className="lp-gf-title">Flights</h1>
        </div>
      )}
      <div className={`lp-trip-search lp-gf-search${page.results ? " is-results" : ""}`}>
        <div className="lp-gf-card">
          <div className="lp-gf-pills">
            <span>
              <GfIcon d="M7 7h11l-3-3 1.4-1.4L22 8l-5.6 5.4L15 12l3-3H7V7zm10 10H6l3 3-1.4 1.4L2 16l5.6-5.4L9 12l-3 3h11v2z" />
              Round trip <Caret />
            </span>
            <span>
              <GfIcon d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm0 2c-3 0-8 1.5-8 4.5V20h16v-1.5c0-3-5-4.5-8-4.5z" />1{" "}
              <Caret />
            </span>
            <span>
              Economy <Caret />
            </span>
          </div>
          <div className="lp-gf-fields">
            <label className={`lp-gf-field${page.focus === "from" ? " is-focus" : ""}`}>
              <span className="lp-gf-ring" aria-hidden="true" />
              <input value={page.from} placeholder="Where from?" readOnly data-cursor="from" />
              {page.focus === "from" && (
                <ul className="lp-trip-sugg">
                  <li className="is-on">London, all airports</li>
                  <li>London Stansted (STN)</li>
                </ul>
              )}
            </label>
            <span className="lp-gf-swap" aria-hidden="true">
              <GfIcon d="M7 7h11l-3-3 1.4-1.4L22 8l-5.6 5.4L15 12l3-3H7V7zm10 10H6l3 3-1.4 1.4L2 16l5.6-5.4L9 12l-3 3h11v2z" />
            </span>
            <label className={`lp-gf-field${page.focus === "to" ? " is-focus" : ""}`}>
              <GfIcon d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z" />
              <input value={page.to} placeholder="Where to?" readOnly data-cursor="to" />
              {page.focus === "to" && (
                <ul className="lp-trip-sugg">
                  <li className="is-on">Lisbon, Portugal (LIS)</li>
                  <li>Porto (OPO)</li>
                </ul>
              )}
            </label>
            <div className={`lp-gf-field lp-gf-dates${page.picker ? " is-focus" : ""}`}>
              <GfIcon d="M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 16H5V9h14v11z" />
              <input value={page.depart ?? ""} placeholder="Departure" readOnly data-cursor="depart" />
              <i className="lp-gf-split" aria-hidden="true" />
              <input value={page.ret ?? ""} placeholder="Return" readOnly data-cursor="return" />
            </div>
          </div>
          <button type="button" className={`lp-gf-go${hot === "search" ? " is-hot" : ""}`} data-cursor="search">
            <GfIcon d="M15.5 14h-.8l-.3-.3A6.5 6.5 0 1 0 9.5 16a6.5 6.5 0 0 0 4.2-1.6l.3.3v.8l5 5 1.5-1.5-5-5zm-6 0a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z" />
            {page.to && page.depart ? "Search" : "Explore"}
          </button>
        </div>
        {page.picker && (
          <div className="lp-trip-picker" role="dialog" aria-label="Choose dates">
            <div className="lp-gf-dlg-head">
              <span className="lp-gf-dlg-trip">
                Round trip <Caret />
              </span>
              <span className="lp-gf-dlg-reset">Reset</span>
              <div className="lp-gf-dlg-dates">
                <GfIcon d="M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 16H5V9h14v11z" />
                <span className={page.depart ? "is-set" : undefined}>{page.depart ?? "Departure"}</span>
                <i />
                <span className={page.ret ? "is-set" : undefined}>{page.ret ?? "Return"}</span>
              </div>
            </div>
            <Month
              title="November 2026"
              days={Array.from({ length: 30 }, (_, i) => i + 1)}
              blanks={6}
              picks={{ out: !!page.depart, back: !!page.ret }}
            />
            <Month
              title="December 2026"
              days={Array.from({ length: 31 }, (_, i) => i + 1)}
              blanks={1}
              picks={{ out: false, back: false }}
            />
            <button type="button" className="lp-trip-done" data-cursor="done">
              Done
            </button>
          </div>
        )}
      </div>
      {!page.results && (
        <div className="lp-gf-below" aria-hidden="true">
          <div className="lp-gf-ai">
            <b>Flexible? Discover the best flight deals with AI</b>
            <span>Describe your ideal trip and let Google Flights find the best deals for you</span>
            <i>Explore deals with AI</i>
          </div>
          <h3>Find cheap flights from United Kingdom to anywhere</h3>
          <div className="lp-gf-chips">
            <span className="is-on">London</span>
            <span>Manchester</span>
            <span>Edinburgh</span>
            <span>Birmingham</span>
          </div>
        </div>
      )}
      {page.results && !page.picked && (
        <section className="lp-trip-results" aria-label="Results">
          <div className="lp-trip-summary">
            <strong>{`${page.from.split(",")[0] || "London"} to ${page.to.split(",")[0] || "Lisbon"}`}</strong>
            <span>{`${OUT_DAY} – ${BACK_DAY} · 1 adult · Economy`}</span>
          </div>
          <div className="lp-trip-filters">
            <span className={`lp-trip-chip${page.filters ? " is-on" : ""}`} data-cursor="f-stops">
              {page.filters ? "Stops: Nonstop" : "Stops"}
            </span>
            <span className={`lp-trip-chip${page.filters ? " is-on" : ""}`} data-cursor="f-bags">
              {page.filters ? "Bags: 1 carry-on" : "Bags"}
            </span>
            <span className={`lp-trip-chip${page.filters ? " is-on" : ""}`} data-cursor="f-times">
              {page.filters ? "Departs 6am–12pm" : "Times"}
            </span>
          </div>
          <div className="lp-trip-tabs" role="tablist">
            <span className="is-on">Best</span>
            <span>
              Cheapest
              <small>from £138</small>
            </span>
          </div>
          <h3>Top departing flights</h3>
          <p className="lp-trip-sub">
            Ranked based on price and convenience. Prices include required taxes and fees for 1 adult.
          </p>
          <ul className="lp-trip-list">
            {outList.map((f) => (
              <FlightRow key={f.id} f={f} hot={hot} page={page} onPick />
            ))}
          </ul>
        </section>
      )}
      {page.picked && !page.options && (
        <section className="lp-trip-results" aria-label="Return flights">
          <h3>{`Return flights · ${BACK_DAY}`}</h3>
          <ul className="lp-trip-list">
            {BACK_FLIGHTS.map((f) => (
              <FlightRow key={f.id} f={f} hot={hot} page={page} onPick={!page.retPicked} />
            ))}
          </ul>
        </section>
      )}
      {page.options && (
        <section className="lp-trip-results" aria-label="Booking options">
          <h3>Booking options</h3>
          <div className="lp-trip-option">
            <div>
              <strong>{AIRLINE}</strong>
              <small>Airline site · cabin bag included</small>
            </div>
            <div className="lp-trip-option-price">
              <strong>{FARE_TEXT}</strong>
              <button
                type="button"
                className={`lp-trip-continue${hot === "continue" ? " is-hot" : ""}`}
                data-cursor="continue"
              >
                Continue
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

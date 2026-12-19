// An invented airline's own checkout: passenger details, seat, bags and payment. Its look is a modern airline site: a clean
// header with the steps, one card per step, and a payment box with the saved card. The airline and its name are made up.

import type { TripPage } from "./landing-trip-data";
import { AIRLINE, CARD, DOB, EMAIL, FARE_TEXT, NAME, REF } from "./landing-trip-data";

const ROWS = [12, 13, 14, 15, 16];
const COLS = ["A", "B", "C", "", "D", "E", "F"];
const STEPS = ["Passengers", "Seats", "Bags", "Payment"] as const;

// Seats someone already has, so the map reads as a real cabin. 14A stays free for Pip to pick.
const TAKEN = new Set([
  "12B",
  "12C",
  "12E",
  "13A",
  "13D",
  "13F",
  "14C",
  "14E",
  "15B",
  "15C",
  "15D",
  "16A",
  "16E",
  "16F",
]);

function stepIndex(aero: TripPage["aero"]): number {
  return aero === "passenger" ? 0 : aero === "seat" ? 1 : aero === "bags" ? 2 : 3;
}

export function AerolumeView({ page, hot }: { page: TripPage; hot: string | null }) {
  const current = stepIndex(page.aero);
  const paying = page.aero === "paying";
  const booked = page.aero === "booked";
  return (
    <div className="lp-trip-aero">
      <header className="lp-trip-aero-bar">
        <span className="lp-trip-aero-mark" aria-hidden="true">
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#1f3d8f"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M3 13l18-8-6 16-3-6z" />
          </svg>
        </span>
        <strong>{AIRLINE}</strong>
        <ol className="lp-trip-aero-steps">
          {STEPS.map((s, i) => (
            <li key={s} className={i === current && !booked ? "is-on" : i < current || booked ? "is-done" : ""}>
              {s}
            </li>
          ))}
        </ol>
      </header>
      {booked ? (
        <div className="lp-trip-aero-body">
          <section className="lp-trip-card lp-trip-confirm">
            <span className="lp-trip-tick" aria-hidden="true">
              ✓
            </span>
            <h3>Booking confirmed</h3>
            <p>{`Reference ${REF}`}</p>
            <p>{`07:10 London → Lisbon, Thu 12 Nov · 18:40 back Sun 15 Nov · seat 14A`}</p>
          </section>
        </div>
      ) : (
        <div className="lp-trip-aero-body">
          {page.aero === "passenger" && (
            <section className="lp-trip-card">
              <h3>Passenger details</h3>
              <div className="lp-trip-grid2">
                <label className="lp-trip-input">
                  <span>Full name</span>
                  <input value={page.name} readOnly placeholder="As on your passport" data-cursor="a-name" />
                </label>
                <label className="lp-trip-input">
                  <span>Email</span>
                  <input value={page.email} readOnly placeholder="you@example.com" data-cursor="a-email" />
                </label>
                <label className="lp-trip-input">
                  <span>Date of birth</span>
                  <input value={page.name ? DOB : ""} readOnly placeholder="Day month year" />
                </label>
              </div>
              <button
                type="button"
                className={`lp-trip-aero-btn${hot === "a-next" ? " is-hot" : ""}`}
                data-cursor="a-next"
              >
                Continue to seats
              </button>
            </section>
          )}
          {page.aero === "seat" && (
            <section className="lp-trip-card">
              <h3>Choose a seat</h3>
              <p className="lp-trip-muted">{`${NAME.split(" ")[0]}, window or aisle. Seat 14A is near the front, with legroom.`}</p>
              <div className="lp-trip-seatmap" role="group" aria-label="Seat map">
                <div className="lp-trip-seatrow lp-trip-seathead" aria-hidden="true">
                  {COLS.map((c) => (
                    <span key={`h-${c || "aisle"}`} className={c ? "lp-trip-seatcol" : "lp-trip-aisle"}>
                      {c}
                    </span>
                  ))}
                </div>
                {ROWS.map((r) => (
                  <div key={r} className="lp-trip-seatrow">
                    {COLS.map((c) =>
                      c === "" ? (
                        <span key={`aisle-${r}`} className="lp-trip-aisle" aria-hidden="true">
                          {r}
                        </span>
                      ) : (
                        <button
                          key={`${r}${c}`}
                          type="button"
                          className={`lp-trip-seat${page.seat === `${r}${c}` ? " is-on" : ""}${hot === `seat-${r}${c}` ? " is-hot" : ""}${TAKEN.has(`${r}${c}`) ? " is-taken" : ""}${r === 14 ? " is-legroom" : ""}`}
                          data-cursor={`seat-${r}${c}`}
                          aria-label={`Seat ${r}${c}`}
                        >
                          {page.seat === `${r}${c}` ? "✓" : ""}
                        </button>
                      ),
                    )}
                  </div>
                ))}
              </div>
              <div className="lp-trip-legend" aria-hidden="true">
                <span>
                  <i className="lp-trip-seat" /> Available
                </span>
                <span>
                  <i className="lp-trip-seat is-legroom" /> Extra legroom
                </span>
                <span>
                  <i className="lp-trip-seat is-taken" /> Taken
                </span>
                <b>{page.seat ? `Seat ${page.seat} · included` : "No seat selected"}</b>
              </div>
              <button
                type="button"
                className={`lp-trip-aero-btn${hot === "a-next2" ? " is-hot" : ""}`}
                data-cursor="a-next2"
              >
                Continue to bags
              </button>
            </section>
          )}
          {page.aero === "bags" && (
            <section className="lp-trip-card">
              <h3>Bags</h3>
              <button type="button" className={`lp-trip-option-row${page.bags ? " is-on" : ""}`} data-cursor="bags-1">
                <span>
                  <strong>1 cabin bag</strong>
                  <small>Up to 7 kg, included</small>
                </span>
                <span className="lp-trip-check">{page.bags ? "✓" : ""}</span>
              </button>
              <button
                type="button"
                className={`lp-trip-aero-btn${hot === "a-pay" ? " is-hot" : ""}`}
                data-cursor="a-pay"
              >
                Continue to payment
              </button>
            </section>
          )}
          {(page.aero === "payment" || paying) && (
            <section className="lp-trip-card lp-trip-pe">
              <h3 className="lp-trip-pe-label">Payment method</h3>
              <div className="lp-trip-link-box">
                <div className="lp-trip-link-row">
                  <span className="lp-trip-link-btn" aria-hidden="true">
                    <b>Link</b>
                  </span>
                  <div>
                    <strong>Pay faster with Link</strong>
                    <small>{EMAIL}</small>
                  </div>
                </div>
                <div className="lp-trip-card-row is-selected">
                  <span className="lp-trip-radio" aria-hidden="true" />
                  <span className="lp-trip-card-name">{CARD}</span>
                  <span className="lp-trip-card-meta">{NAME}</span>
                </div>
              </div>
              <button
                type="button"
                className={`lp-trip-pay${paying ? " is-busy" : ""}${hot === "pay" ? " is-hot" : ""}`}
                data-cursor="pay"
              >
                {paying ? <span className="lp-trip-spinner" role="img" aria-label="Paying" /> : `Pay ${FARE_TEXT}.00`}
              </button>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

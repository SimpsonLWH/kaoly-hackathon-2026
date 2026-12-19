import { useState } from "react";
import { AppMark, BrandIcon, type BrandName } from "./brand-icon";
import {
  type ConnectionCalls,
  connectionCalls,
  type MailHealth,
  useGoogleAccounts,
  useMailHealth,
  useUnconfirmedCleanups,
} from "./data/connections";
import {
  accountRow,
  disconnectWarning,
  type GoogleAccount,
  PRODUCT_NAME,
  type Product,
} from "./google-connections-model";
import { errorText, Switch } from "./settings-parts";
import { useSingleFlight } from "./single-flight";

// Settings → Connected accounts: a card per Google account with a switch for each product. Connecting leaves for Google's consent page; Google's
// answer comes back to /connect, which ConnectReturn finishes. Shown when the "google-connections" feature is on.

// Each product's own mark, local inline SVG, drawn unaltered.
const PRODUCT_BRAND: Record<Product, BrandName> = {
  gmail: "gmail",
  calendar: "google-calendar",
  drive: "google-drive",
  contacts: "google-contacts",
};

function healthLine(h: MailHealth): string {
  if (h.state === "needs_reconnecting") return "Reading your mail: reconnect an account to carry on.";
  const stuck = h.staleJobs + h.exhaustedJobs;
  const tail =
    stuck > 0
      ? ` ${stuck >= 100 ? "100 or more" : stuck} ${stuck === 1 ? "message" : "messages"} could not be read.`
      : "";
  return h.state === "working" ? `Reading your mail: working.${tail}` : `Reading your mail: a little behind.${tail}`;
}

export function GoogleConnections({ calls = connectionCalls }: { calls?: ConnectionCalls }) {
  const accounts = useGoogleAccounts();
  const health = useMailHealth();
  // Disconnects of consents that never became an account, which Google never confirmed.
  const cleanups = useUnconfirmedCleanups() ?? [];
  const { busy, run } = useSingleFlight();
  const [problem, setProblem] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);

  // No product is the one up-front consent for everything at once; a product alone asks for that one (switching it on later).
  function connect(product?: Product, reconnect?: string) {
    return run(`${reconnect ?? "new"}:${product ?? "all"}`, async () => {
      setProblem(null);
      try {
        window.location.assign(await calls.start(product, reconnect));
      } catch (err) {
        setProblem(errorText(err));
      }
    });
  }

  function pause(id: string, product: Product, paused: boolean) {
    return run(`${id}:${product}:pause`, async () => {
      setProblem(null);
      try {
        await calls.setPaused(id, product, paused);
      } catch (err) {
        setProblem(errorText(err));
      }
    });
  }

  function label(id: string, area: "work" | "personal") {
    return run(`${id}:area`, async () => {
      setProblem(null);
      try {
        await calls.setArea(id, area);
      } catch (err) {
        setProblem(errorText(err));
      }
    });
  }

  function confirmCleanup(id: string) {
    return run(`${id}:cleanup`, async () => {
      setProblem(null);
      try {
        await calls.confirmCleanup(id);
      } catch (err) {
        setProblem(errorText(err));
      }
    });
  }

  function confirmRemoved(id: string) {
    return run(`${id}:removed`, async () => {
      setProblem(null);
      try {
        await calls.confirmRemoved(id);
      } catch (err) {
        setProblem(errorText(err));
      }
    });
  }

  function disconnect(id: string) {
    return run(`${id}:disconnect`, async () => {
      setProblem(null);
      try {
        await calls.disconnect(id);
        setConfirming(null);
      } catch (err) {
        setProblem(errorText(err));
      }
    });
  }

  const rows = accounts?.map(accountRow) ?? [];

  // Off to On asks Google for that product (a product Google hasn't given Split yet) or resumes it; On to Off pauses it.
  function flip(account: GoogleAccount, product: Product, on: boolean) {
    if (!account.products.includes(product)) return connect(product, account._id);
    return pause(account._id, product, !on);
  }

  return (
    <section className="accounts" aria-label="Google accounts">
      {accounts === undefined && <p className="empty">Loading…</p>}
      {health && (
        <p className="accounts-line" role="status">
          {healthLine(health)}
        </p>
      )}
      {rows.map((row, i) => {
        const account = accounts?.[i] as GoogleAccount;
        return (
          <article key={row.id} className="google-card" aria-label={row.email}>
            <header className="google-card-head">
              <span className="brand-tile accounts-logo" aria-hidden="true">
                <AppMark slug="google" name="Google" size={26} />
              </span>
              <div className="accounts-text">
                <span className="accounts-name">{row.email}</span>
                {row.status && <span className="accounts-line">{row.status}</span>}
                {row.notice && (
                  <span className="accounts-soon" role="status">
                    {row.notice}
                  </span>
                )}
              </div>
              {row.needsMorePermission && (
                <button
                  type="button"
                  className="accounts-button"
                  disabled={busy !== null}
                  aria-label={`Allow one more permission for ${row.email}`}
                  onClick={() => void connect(row.morePermissionVia, row.id)}
                >
                  Allow
                </button>
              )}
              {row.canReconnect && (
                <button
                  type="button"
                  className="accounts-button"
                  disabled={busy !== null}
                  aria-label={`Reconnect ${row.email}`}
                  onClick={() => void connect(undefined, row.id)}
                >
                  Reconnect
                </button>
              )}
            </header>
            <ul className="google-products">
              {row.products.map(({ product, on }) => (
                <li key={product} className="google-product">
                  <span className="google-product-name">
                    <BrandIcon name={PRODUCT_BRAND[product]} size={20} />
                    {PRODUCT_NAME[product]}
                  </span>
                  <Switch
                    label={`${PRODUCT_NAME[product]} for ${row.email}`}
                    on={on}
                    disabled={!row.canSwitch || busy !== null}
                    onChange={(next) => void flip(account, product, next)}
                  />
                </li>
              ))}
            </ul>
            {account.status === "active" && (
              <div className="google-product" role="group" aria-label={`Work or Personal for ${row.email}`}>
                <span className="google-product-name">
                  {account.area ? "This account is for" : "Is this account for work or personal?"}
                </span>
                <span className="google-card-foot-buttons">
                  {(["work", "personal"] as const).map((area) => (
                    <button
                      key={area}
                      type="button"
                      className="accounts-button"
                      aria-pressed={account.area === area}
                      disabled={busy !== null}
                      aria-label={`${area === "work" ? "Work" : "Personal"} for ${row.email}`}
                      onClick={() => void label(row.id, area)}
                    >
                      {area === "work" ? "Work" : "Personal"}
                    </button>
                  ))}
                </span>
              </div>
            )}
            {(row.canDisconnect || row.canConfirmRemoved) && (
              <footer className="google-card-foot">
                {confirming === row.id && (
                  <span className="accounts-line" role="alert">
                    {disconnectWarning(row.email)}
                  </span>
                )}
                {row.canConfirmRemoved && (
                  <button
                    type="button"
                    className="accounts-button"
                    disabled={busy !== null}
                    aria-label={`I've removed Pemblo from ${row.email}`}
                    onClick={() => void confirmRemoved(row.id)}
                  >
                    I've removed Pemblo
                  </button>
                )}
                {row.canDisconnect &&
                  (confirming === row.id ? (
                    <>
                      <button
                        type="button"
                        className="accounts-button"
                        disabled={busy !== null}
                        aria-busy={busy === `${row.id}:disconnect` || undefined}
                        aria-label={`Yes, disconnect ${row.email}`}
                        onClick={() => void disconnect(row.id)}
                      >
                        {busy === `${row.id}:disconnect` ? "Disconnecting…" : "Disconnect"}
                      </button>
                      <button type="button" className="accounts-button" onClick={() => setConfirming(null)}>
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="accounts-button"
                      disabled={busy !== null}
                      aria-label={`Disconnect ${row.email}`}
                      onClick={() => setConfirming(row.id)}
                    >
                      Disconnect
                    </button>
                  ))}
              </footer>
            )}
          </article>
        );
      })}
      {cleanups.length > 0 && (
        <ul className="accounts-card">
          {cleanups.map((c) => (
            <li key={c._id} className="accounts-row">
              <span className="brand-tile accounts-logo" aria-hidden="true">
                <AppMark slug="google" name="Google" size={26} />
              </span>
              <div className="accounts-text">
                <span className="accounts-name">{c.accountEmail}</span>
                <span className="accounts-soon" role="status">
                  {c.message}
                </span>
              </div>
              <div className="accounts-actions">
                <button
                  type="button"
                  className="accounts-button"
                  disabled={busy !== null}
                  aria-label={`I've removed Pemblo from ${c.accountEmail}`}
                  onClick={() => void confirmCleanup(c._id)}
                >
                  I've removed Pemblo
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {accounts !== undefined && (
        <button
          type="button"
          className="accounts-button"
          disabled={busy !== null}
          aria-busy={busy === "new:all" || undefined}
          onClick={() => void connect()}
        >
          {busy === "new:all" ? "Opening…" : "+ Connect a Google account"}
        </button>
      )}
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </section>
  );
}

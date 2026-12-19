import { useState } from "react";
import { type ConnectionCalls, connectionCalls, useSlackAccounts } from "./data/connections";
import { errorText } from "./settings-parts";
import { useSingleFlight } from "./single-flight";

// Settings → Connected accounts: Slack. Pemblo reads the channels the person is already in, so it knows what is said at work. It never
// reads direct messages and never posts. Shown only when the "slack-connection" feature is on (the page passes `on`).

export function SlackConnection({ calls = connectionCalls }: { calls?: ConnectionCalls }) {
  const accounts = useSlackAccounts(true);
  const { busy, run } = useSingleFlight();
  const [problem, setProblem] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);

  function connect(reconnect?: string) {
    return run(`slack:${reconnect ?? "new"}`, async () => {
      setProblem(null);
      try {
        window.location.assign(await calls.startSlack(reconnect));
      } catch (err) {
        setProblem(errorText(err));
      }
    });
  }

  function disconnect(id: string) {
    return run(`slack:${id}:off`, async () => {
      setProblem(null);
      try {
        await calls.disconnect(id);
        setConfirming(null);
      } catch (err) {
        setProblem(errorText(err));
      }
    });
  }

  const rows = accounts ?? [];
  const leaving = (status: string, revoke: string | null) => status === "revoking" || revoke !== null;

  return (
    <section className="accounts" aria-label="Slack">
      <ul className="accounts-card">
        {rows.map((a) => (
          <li key={a._id} className="accounts-row">
            <div className="accounts-text">
              <span className="accounts-name">{a.accountEmail}</span>
              <span className="accounts-line">
                {leaving(a.status, a.revoke)
                  ? "Disconnecting…"
                  : a.status === "needs_reconnect"
                    ? "Slack stopped letting Pemblo in. Reconnect to carry on."
                    : "Pemblo reads the channels you are in."}
              </span>
            </div>
            <div className="accounts-actions">
              {a.status === "needs_reconnect" && !leaving(a.status, a.revoke) && (
                <button
                  type="button"
                  className="accounts-button"
                  disabled={busy !== null}
                  onClick={() => void connect(a._id)}
                >
                  Reconnect
                </button>
              )}
              {confirming === a._id ? (
                <>
                  <span className="accounts-line">Pemblo will stop reading this workspace.</span>
                  <button
                    type="button"
                    className="accounts-button"
                    disabled={busy !== null}
                    aria-label={`Confirm disconnect ${a.accountEmail}`}
                    onClick={() => void disconnect(a._id)}
                  >
                    Disconnect
                  </button>
                  <button type="button" className="accounts-button" onClick={() => setConfirming(null)}>
                    Cancel
                  </button>
                </>
              ) : (
                !leaving(a.status, a.revoke) && (
                  <button
                    type="button"
                    className="accounts-button"
                    disabled={busy !== null}
                    aria-label={`Disconnect ${a.accountEmail}`}
                    onClick={() => setConfirming(a._id)}
                  >
                    Disconnect
                  </button>
                )
              )}
            </div>
          </li>
        ))}
        {accounts && rows.length === 0 && (
          <li className="accounts-row">
            <div className="accounts-text">
              <span className="accounts-name">Slack</span>
              <span className="accounts-line">Let Pemblo read the channels you are in. No direct messages.</span>
            </div>
            <div className="accounts-actions">
              <button type="button" className="accounts-button" disabled={busy !== null} onClick={() => void connect()}>
                {busy === "slack:new" ? "Opening…" : "Connect Slack"}
              </button>
            </div>
          </li>
        )}
      </ul>
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </section>
  );
}

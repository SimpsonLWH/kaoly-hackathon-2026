import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { connectionCalls } from "./data/connections";
import { useThreadData } from "./data/thread-source";
import { FADE } from "./motion";
import { Inert } from "./needs-go";
import "./needs-go.css";

// A run that stopped because an account it needs was signed out (step 1, 2 and 6). The card names the account and sends the owner
// to the provider's consent page; coming back resumes the run, so there is nothing else to press.

const PROVIDER_NAME: Record<string, string> = { google: "Google", slack: "Slack", microsoft: "Microsoft" };

export function reconnectWords(provider: string): string {
  const name = PROVIDER_NAME[provider] ?? "The account";
  return `${name} stopped letting Pemblo in. Reconnect to carry on.`;
}

export function ThreadReconnects({ agent, threadId }: { agent: string; threadId: string }) {
  const { useThreadReconnects } = useThreadData();
  const rows = useThreadReconnects(threadId);
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const reconnect = async (row: { connectionId: string; provider: string }) => {
    setBusy(row.connectionId);
    setFailed(false);
    try {
      const url =
        row.provider === "slack"
          ? await connectionCalls.startSlack(row.connectionId)
          : await connectionCalls.start(undefined, row.connectionId);
      window.location.assign(url);
    } catch {
      setBusy(null);
      setFailed(true);
    }
  };
  return (
    <AnimatePresence initial={false}>
      {rows.map((row) => (
        <motion.section key={row.runId} className="needs-go" aria-label={`${agent} needs you to reconnect`} {...FADE}>
          <header className="needs-go-head">
            <span className="needs-go-kicker">{`${agent} needs your attention`}</span>
          </header>
          <p className="needs-go-question">
            <Inert text={row.accountEmail} newlines="plain" />
          </p>
          <p className="needs-go-reason">{failed ? "That did not start. Try again." : reconnectWords(row.provider)}</p>
          <div className="needs-go-options">
            <button
              type="button"
              className="needs-go-option primary"
              disabled={busy === row.connectionId}
              onClick={() => void reconnect(row)}
            >
              Reconnect
            </button>
          </div>
        </motion.section>
      ))}
    </AnimatePresence>
  );
}

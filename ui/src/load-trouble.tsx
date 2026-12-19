import { type ReactNode, useEffect, useState } from "react";
import { AgentLogo } from "./ui";

/** How long a first load may take before the page says it is having trouble. */
export const TROUBLE_AFTER_MS = 8_000;

/** The first connection didn't come up: a calm page with Try again, never a blank one. */
export function LoadTrouble({ onRetry }: { onRetry: () => void }) {
  return (
    <main className="load-trouble" role="alert">
      <AgentLogo size={40} />
      <p>Pemblo is having trouble loading. Trying again…</p>
      <button type="button" className="si-button" onClick={onRetry}>
        Try again
      </button>
    </main>
  );
}

/** Shows what is given while something loads; if it is still loading after a while, the trouble line with Try again instead. */
export function SlowLoad({ children, after = TROUBLE_AFTER_MS }: { children: ReactNode; after?: number }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), after);
    return () => window.clearTimeout(timer);
  }, [after]);
  return slow ? <LoadTrouble onRetry={() => location.reload()} /> : children;
}

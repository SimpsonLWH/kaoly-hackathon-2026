import { useCallback, useRef, useState } from "react";

// One request at a time for a group of buttons (connect, sign in, disconnect): while one is on its
// way, every press in the group does nothing and the pressed one shows busy. The check is on a ref,
// so two presses before the page redraws still make one request.
export function useSingleFlight() {
  const inFlight = useRef<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const run = useCallback(async (key: string, fn: () => Promise<void>): Promise<void> => {
    if (inFlight.current !== null) return;
    inFlight.current = key;
    setBusy(key);
    try {
      await fn();
    } finally {
      inFlight.current = null;
      setBusy(null);
    }
  }, []);
  return { busy, run };
}

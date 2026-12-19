"use client";
// Data hook for a Tom case. UI components stay thin and only call these functions.
import { useCallback, useEffect, useState } from "react";
import type { CaseView } from "./machine";

export function useCase(id: string) {
  const [view, setView] = useState<CaseView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/cases/${id}`, { cache: "no-store" });
    const json = await res.json();
    if (json.ok) setView(json.view);
    else setError(json.error ?? "error");
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = useCallback(
    async (action: "approve" | "reject" | "accept", body?: Record<string, unknown>) => {
      setBusy(true);
      setError(null);
      try {
        const res = await fetch(`/api/cases/${id}/${action}`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body ?? {}),
        });
        const json = await res.json();
        if (json.view) setView(json.view);
        if (!json.ok) setError(json.error ?? "error");
      } finally {
        setBusy(false);
      }
    },
    [id],
  );

  return { view, error, busy, reload: load, approve: () => act("approve"), reject: (reason = "") => act("reject", { reason }), accept: () => act("accept") };
}

/** Start the bakery scenario for this browser session. Returns the case id. */
export async function askTom(): Promise<string> {
  const res = await fetch("/api/bakery", { method: "POST" });
  const json = await res.json();
  if (!json.ok) throw new Error(json.error ?? "bakery intake failed");
  return json.case_id as string;
}

export const formatEuros = (cents: number) => `€${(cents / 100).toFixed(2)}`;
export const formatDuration = (ms: number | null) => (ms == null ? "unavailable" : ms < 60000 ? `${Math.round(ms / 1000)} s` : `${Math.round(ms / 60000)} min`);

"use client";
// Data hook for the shared approval queue. UI stays thin.
import { useCallback, useEffect, useState } from "react";
import type { ApprovalItem } from "../contract";

export function useApprovals(state: string | null = null) {
  const [items, setItems] = useState<ApprovalItem[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [last, setLast] = useState<Record<string, unknown> | null>(null);
  const load = useCallback(async () => {
    const r = await fetch(`/api/approvals${state ? `?state=${state}` : ""}`, { cache: "no-store" });
    setItems((await r.json()).items ?? []);
  }, [state]);
  useEffect(() => { void load(); }, [load]);
  const decide = useCallback(async (id: string, action: "approve" | "reject", reason = "") => {
    setBusy(id);
    try {
      const r = await fetch(`/api/approvals/${encodeURIComponent(id)}/${action}`, {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ reason }),
      });
      setLast(await r.json());
      await load();
    } finally { setBusy(null); }
  }, [load]);
  return { items, busy, last, reload: load, decide };
}

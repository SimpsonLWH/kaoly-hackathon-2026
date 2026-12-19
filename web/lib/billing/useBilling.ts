"use client";
// Data hooks for billing screens. UI components stay thin so a later reskin only touches markup.
import { useCallback, useEffect, useState } from "react";

export type Category = "candidate_unbilled" | "billed_overdue";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any;

export function useBillingList(category: Category, limit = 25) {
  const [data, setData] = useState<Json | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => {
    try {
      const r = await fetch(`/api/billing/candidates?category=${category}&limit=${limit}`, { cache: "no-store" });
      setData(await r.json());
      setError(null);
    } catch (e) { setError(String(e)); }
  }, [category, limit]);
  useEffect(() => { void reload(); }, [reload]);
  return { data, error, reload };
}

export async function decide(id: string, action: "approve" | "reject", reason?: string): Promise<Json> {
  const r = await fetch(`/api/billing/${encodeURIComponent(id)}/${action}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(reason ? { reason } : {}),
  });
  return r.json();
}

export function useTrace(id: string | null) {
  const [data, setData] = useState<Json | null>(null);
  useEffect(() => {
    if (!id) { setData(null); return; }
    void fetch(`/api/billing/trace/${encodeURIComponent(id)}`).then((r) => r.json()).then(setData);
  }, [id]);
  return data;
}

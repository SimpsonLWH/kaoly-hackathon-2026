import { useMutation, useQuery } from "../backend/react";
import { useEffect, useRef } from "react";
import { api } from "./backend";

// Today's home card (convex/home.ts): the first time Home opens on a local day it claims the card; the page then reads it live, so a row
// that gets done leaves it. Null while loading or when the card is not switched on for this owner.

export interface HomeRow {
  id: string;
  kind: "task" | "routine";
  title: string;
  reason: string;
}
export interface HomeCardData {
  briefOn: boolean;
  claimedAt: number;
  rows: HomeRow[];
}

export function useHomeCard(): HomeCardData | null {
  const claim = useMutation(api.home.claim);
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    void (async () => claim({}))().catch(() => undefined);
  }, [claim]);
  const card = useQuery(api.home.today, {});
  if (!card) return null;
  return {
    briefOn: card.briefOn,
    claimedAt: card.claimedAt,
    rows: card.rows.map((r: any) => ({ id: String(r.id), kind: r.kind, title: r.title, reason: r.reason })),
  };
}

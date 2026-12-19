// Join the court fact specs with the committed evidence manifest (web/data/evidence/manifest.json).
// A fact the data worker marked not_reproduced stays hidden (resolveFacts drops it).
import { getFact } from "../evidence/manifest";
import { FACTS, resolveFacts, type FactId, type FactValue } from "./evidence";

function euros(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${sign}EUR ${whole}.${String(abs % 100).padStart(2, "0")}`;
}

export function manifestLookup(id: FactId): FactValue | null {
  const f = getFact(id);
  if (!f) return null;
  const unit = f.unit === "eur_cents" ? "cents" : f.unit;
  let display = unit === "cents" ? `${euros(f.value)}${f.vat_basis ? ` ${f.vat_basis}` : ""}` : `${f.value} ${f.unit}`;
  if (id === "parts_43_15" && typeof f.details?.in_branch_warehouse_qty_aware === "number") display = `${f.value} jobs, ${f.details.in_branch_warehouse_qty_aware} with the part in branch stock`;
  if (id === "unbilled_63k" && typeof f.details?.candidates === "number") display += ` across ${f.details.candidates} visits`;
  if (id === "within_2_days" && typeof f.details?.sent_quotes === "number") display = `${f.details.share_pct_1dp}% (${f.value.toLocaleString("en-US")} of ${f.details.sent_quotes.toLocaleString("en-US")})`;
  if (id === "a_envoyer_34" && typeof f.details?.quotes === "number") display = `${f.details.quotes} quotes, ${display} face value`;
  if (id === "scenario_1_32m" && typeof f.details?.base_sent_value_cents === "number") display += ` on a sent base of ${euros(f.details.base_sent_value_cents)} HT`;
  return {
    id, value: f.value, unit, display,
    verified: f.status === "reproduced" || f.status === "reproduced_with_difference",
    sources: f.citations?.slice(0, 5),
  };
}

export function allFactValues() {
  return resolveFacts(Object.keys(FACTS) as FactId[], manifestLookup);
}

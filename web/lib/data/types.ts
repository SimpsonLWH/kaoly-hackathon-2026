import type { Branch, SourceRef } from "../contract";

/** Every index record carries `src`: the raw file under data/ and the row key. */
export interface Indexed { src: SourceRef }

export interface QuoteRec extends Indexed {
  id: string; branch: Branch; customer_id: string; requested: string | null; sent: string | null;
  lead_source: string; work_type: string; amount_cents: number | null; status: string;
  responded: string | null; drafted_by: string; intervention_id: string | null;
}
export interface InterventionRec extends Indexed {
  id: string; branch: Branch; requested: string | null; channel: string; customer_id: string;
  equipment: string; type: string; priority: string; tech: string; date: string | null;
  duration_min: number | null; status: string; result: string; fault_code: string | null;
  contract_id: string | null; origin_id: string | null;
  /** Only for interventions requested on/after TEXT_SINCE, truncated. */
  symptom?: string; report?: string;
}
export interface PlannedRec extends Indexed {
  id: string; date: string; slot: string; branch: Branch; customer_id: string; customer_name: string;
  equipment: string; type: string; priority: string; tech: string; status: string;
  part_awaited: string | null; origin_id: string | null; dispatch_notes: string;
}
export interface PlanningRec extends Indexed { date: string; staff_id: string; status: string; on_call: boolean }
export interface InvoiceRec extends Indexed {
  id: string; branch: Branch; date: string | null; customer_id: string; nature: string;
  intervention_id: string | null; contract_id: string | null; amount_ht_cents: number | null;
  amount_ttc_cents: number | null; due: string | null; paid: string | null; reminders: number | null;
}
export interface PartRec extends Indexed {
  ref: string; label: string; family: string; brand: string; buy_cents: number | null; sell_cents: number | null;
  stock_paris: number | null; stock_lyon: number | null; reorder_threshold: number | null;
}
export interface VehicleStockRec extends Indexed { tech: string; ref: string; qty: number | null; kit_target: number | null }
export interface CustomerRec extends Indexed {
  id: string; branch: Branch; name: string; chain: string | null; segment: string; postal: string;
  city: string; siret: string | null; created: string | null; active: boolean; credit_limit_cents: number | null;
}
export interface StaffRec extends Indexed {
  id: string; first_name: string; last_name: string; initials: string; role: string; service: string;
  site: string; branch: Branch | null; manager: string | null; start: string | null; end: string | null;
  contract: string; level: string | null;
}
export interface ContractRec extends Indexed {
  id: string; customer_id: string; tier: string; start: string | null; renewal: string;
  annual_cents: number | null; machines: number | null; end: string | null; status: string; last_renewal: string | null;
}

export interface IndexFiles {
  quotes: QuoteRec[];
  interventions: InterventionRec[];
  interventions_planned: PlannedRec[];
  planning: PlanningRec[];
  invoices: InvoiceRec[];
  parts: PartRec[];
  vehicle_stock: VehicleStockRec[];
  customers: CustomerRec[];
  staff: StaffRec[];
  contracts: ContractRec[];
}
export type IndexName = keyof IndexFiles;
export const INDEX_NAMES: IndexName[] = [
  "quotes", "interventions", "interventions_planned", "planning", "invoices",
  "parts", "vehicle_stock", "customers", "staff", "contracts",
];

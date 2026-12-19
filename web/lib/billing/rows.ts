// Normalize raw export rows into one shape per entity. Every record keeps a SourceRef to its raw row.
import type { Branch, SourceRef } from "../contract";
import { amountToCents, durationToMinutes, toIsoDate } from "./parse";

export type VisitType = "repair" | "return" | "leak_check" | "preventive" | "install" | "quote_visit" | "other";
export type VisitStatus = "done" | "client_absent" | "cancelled" | "other";

export interface Visit {
  id: string;
  branch: Branch;
  date: string | null; // visit date (fallback: request date)
  client: string;
  equipment_id: string | null;
  type: VisitType;
  status: VisitStatus;
  result: string;
  duration_min: number | null;
  contract_id: string | null; // as typed on the visit (IDF only)
  parts: { ref: string; qty: number }[];
  source: SourceRef;
}

export interface Invoice {
  id: string;
  branch: Branch;
  date: string | null;
  client: string;
  nature: string; // lower case: intervention | contrat | acompte | installation | vente_materiel | reparation
  visit_ref: string | null;
  contract_id: string | null;
  ht_cents: number;
  ttc_cents: number;
  due: string | null;
  paid: string | null;
  reminders: number;
  source: SourceRef;
}

export interface Contract {
  id: string;
  client: string;
  formula: "Essentiel" | "Confort" | "Premium";
  start: string | null;
  end: string | null;
  status: string;
  source: SourceRef;
}

export interface Equipment { id: string; client: string; contract_id: string | null }
export interface CatalogPart { ref: string; label: string; sale_cents: number }

export interface RawTables {
  interventions_idf: Record<string, string>[];
  interventions_lyon: Record<string, string>[];
  pieces_utilisees: Record<string, string>[];
  factures_idf: Record<string, string>[];
  factures_lyon: Record<string, string>[];
  contrats: Record<string, string>[];
  parc: Record<string, string>[];
  catalogue: Record<string, string>[];
}

export const FILES = {
  interventions_idf: "interventions/interventions_idf.csv",
  interventions_lyon: "interventions/interventions_lyon.csv",
  pieces_utilisees: "interventions/pieces_utilisees.csv",
  factures_idf: "finance/factures_idf_sage.csv",
  factures_lyon: "finance/factures_lyon_ebp.csv",
  contrats: "contrats/contrats_maintenance.csv",
  parc: "parc/parc_equipements.csv",
  catalogue: "stock/catalogue_pieces.csv",
} as const;

const IDF_TYPE: Record<string, VisitType> = {
  depannage: "repair", revisite: "return", controle_etancheite: "leak_check",
  preventive: "preventive", installation: "install", visite_devis: "quote_visit",
};
const LYON_TYPE: Record<string, VisitType> = {
  DEP: "repair", RETOUR: "return", "CTRL FLUIDE": "leak_check", PREV: "preventive", INSTAL: "install", VISITE: "quote_visit",
};
function status(raw: string): VisitStatus {
  const s = raw.toLowerCase().replace(/_/g, " ");
  if (s === "terminee") return "done";
  if (s === "client absent") return "client_absent";
  if (s === "annulee") return "cancelled";
  return "other";
}

const PART_RE = /[A-Z]{3,6}-[A-Z]{3}-\d{3}/g;

export interface Normalized {
  visits: Visit[];
  duplicate_visit_rows: number;
  invoices: Invoice[];
  contracts: Contract[];
  equipment: Map<string, Equipment>;
  catalogue: Map<string, CatalogPart>;
}

export function normalize(raw: RawTables): Normalized {
  const partsByVisit = new Map<string, { ref: string; qty: number }[]>();
  for (const r of raw.pieces_utilisees) {
    const list = partsByVisit.get(r.intervention_id) ?? [];
    list.push({ ref: r.ref_piece, qty: Number(r.quantite) || 1 });
    partsByVisit.set(r.intervention_id, list);
  }

  const seen = new Set<string>();
  let dup = 0;
  const visits: Visit[] = [];
  const add = (v: Visit) => {
    if (seen.has(v.id)) { dup++; return; }
    seen.add(v.id);
    visits.push(v);
  };
  for (const r of raw.interventions_idf) {
    add({
      id: r.intervention_id, branch: "paris",
      date: toIsoDate(r.debut_intervention) ?? toIsoDate(r.date_demande),
      client: r.client_ref, equipment_id: r.equipement_id || null,
      type: IDF_TYPE[r.type] ?? "other", status: status(r.statut), result: r.resultat,
      duration_min: durationToMinutes(r.duree_sur_site_min), contract_id: r.contrat_id || null,
      parts: partsByVisit.get(r.intervention_id) ?? [],
      source: { file: FILES.interventions_idf, key: r.intervention_id },
    });
  }
  for (const r of raw.interventions_lyon) {
    const id = r["N° bon"];
    const parts = [...(partsByVisit.get(id) ?? [])];
    for (const ref of new Set(r["Observations"]?.match(PART_RE) ?? [])) {
      if (!parts.some((p) => p.ref === ref)) parts.push({ ref, qty: 1 });
    }
    const mat = r["Matériel"];
    add({
      id, branch: "lyon",
      date: toIsoDate(r["Date interv"]) ?? toIsoDate(r["Date demande"]),
      client: r["Code client"], equipment_id: /^EQ-\d+$/.test(mat) ? mat : null,
      type: LYON_TYPE[r["Type"]] ?? "other", status: status(r["Etat"]), result: r["Résultat"],
      duration_min: durationToMinutes(r["Durée"]), contract_id: null, parts,
      source: { file: FILES.interventions_lyon, key: id },
    });
  }

  const invoices: Invoice[] = [];
  for (const r of raw.factures_idf) {
    invoices.push({
      id: r.numero, branch: "paris", date: toIsoDate(r.date_facture), client: r.client_ref,
      nature: r.nature.toLowerCase(), visit_ref: r.intervention_id || null, contract_id: r.contrat_id || null,
      ht_cents: amountToCents(r.montant_ht) ?? 0, ttc_cents: amountToCents(r.montant_ttc) ?? 0,
      due: toIsoDate(r.date_echeance), paid: toIsoDate(r.date_reglement), reminders: Number(r.nb_relances) || 0,
      source: { file: FILES.factures_idf, key: r.numero },
    });
  }
  for (const r of raw.factures_lyon) {
    const id = r["N° pièce"];
    invoices.push({
      id, branch: "lyon", date: toIsoDate(r["Date"]), client: r["Code client"],
      nature: r["Nature"].toLowerCase(), visit_ref: r["Réf. bon"] || null, contract_id: null,
      ht_cents: amountToCents(r["Total HT"]) ?? 0, ttc_cents: amountToCents(r["Total TTC"]) ?? 0,
      due: toIsoDate(r["Echéance"]), paid: toIsoDate(r["Réglée le"]), reminders: Number(r["Relances"]) || 0,
      source: { file: FILES.factures_lyon, key: id },
    });
  }

  const contracts: Contract[] = raw.contrats.map((r) => ({
    id: r.contrat_id, client: r.client_ref, formula: r.formule as Contract["formula"],
    start: toIsoDate(r.date_debut), end: toIsoDate(r.date_fin), status: r.statut,
    source: { file: FILES.contrats, key: r.contrat_id },
  }));

  const equipment = new Map<string, Equipment>();
  for (const r of raw.parc) equipment.set(r.equipement_id, { id: r.equipement_id, client: r.client_ref, contract_id: r.contrat_id || null });

  const catalogue = new Map<string, CatalogPart>();
  for (const r of raw.catalogue) {
    const c = amountToCents(r.prix_vente_ht);
    if (c != null) catalogue.set(r.ref, { ref: r.ref, label: r.libelle, sale_cents: c });
  }
  return { visits, duplicate_visit_rows: dup, invoices, contracts, equipment, catalogue };
}

/**
 * Pure transforms from raw rows (per data/SCHEMA.json) to compact index records.
 * Personal contact fields (emails, phones, contact names, addresses) are dropped on purpose:
 * nothing in the app may contact a person from data/.
 */
import type { Branch } from "../contract";
import { branchFromSite, durationToMin, eurosToCents, intOrNull, normDate, normSiret, parseCsv, type Row } from "./parse";
import type {
  ContractRec, CustomerRec, IndexFiles, InterventionRec, InvoiceRec, PartRec, PlannedRec,
  PlanningRec, QuoteRec, StaffRec, VehicleStockRec,
} from "./types";

export const TEXT_SINCE = "2026-09-01";
export const SCHEDULE_SINCE = "2026-12-01";
const nz = (s: string | undefined) => (s && s.trim() ? s.trim() : null);
const trunc = (s: string | undefined, n = 240) => (s && s.length > n ? s.slice(0, n) + "…" : s ?? "");
const br = (site: string, fallback: Branch): Branch => branchFromSite(site) ?? fallback;

export function quotes(rows: Row[]): QuoteRec[] {
  return rows.map((r) => ({
    id: r.devis_id, branch: br(r.agence, "paris"), customer_id: r.client_ref,
    requested: normDate(r.date_demande), sent: normDate(r.date_envoi), lead_source: r.origine,
    work_type: r.objet, amount_cents: eurosToCents(r.montant_ht), status: r.statut,
    responded: normDate(r.date_reponse), drafted_by: r.redige_par, intervention_id: nz(r.intervention_liee),
    src: { file: "commerce/devis.csv", key: r.devis_id },
  }));
}

export function interventionsIdf(rows: Row[]): InterventionRec[] {
  return rows.map((r) => {
    const requested = normDate(r.date_demande);
    const rec: InterventionRec = {
      id: r.intervention_id, branch: "paris", requested, channel: r.canal, customer_id: r.client_ref,
      equipment: r.equipement_id, type: r.type, priority: r.priorite, tech: r.technicien,
      date: normDate(r.debut_intervention), duration_min: intOrNull(r.duree_sur_site_min), status: r.statut,
      result: r.resultat, fault_code: nz(r.code_panne), contract_id: nz(r.contrat_id),
      origin_id: nz(r.intervention_origine), src: { file: "interventions/interventions_idf.csv", key: r.intervention_id },
    };
    if (requested && requested >= TEXT_SINCE) {
      rec.symptom = trunc(r.symptome_client);
      rec.report = trunc(r.compte_rendu);
    }
    return rec;
  });
}

export function interventionsLyon(rows: Row[]): InterventionRec[] {
  return rows.map((r) => {
    const requested = normDate(r["Date demande"]);
    const rec: InterventionRec = {
      id: r["N° bon"], branch: "lyon", requested, channel: r["Canal"], customer_id: r["Code client"],
      equipment: r["Matériel"], type: r["Type"], priority: r["Prio"], tech: r["Tech"],
      date: normDate(r["Date interv"]), duration_min: durationToMin(r["Durée"]), status: r["Etat"],
      result: r["Résultat"], fault_code: null, contract_id: null, origin_id: null,
      src: { file: "interventions/interventions_lyon.csv", key: r["N° bon"] },
    };
    if (requested && requested >= TEXT_SINCE) {
      rec.symptom = trunc(r["Panne signalée"]);
      rec.report = trunc(r["Observations"]);
    }
    return rec;
  });
}

export function planned(rows: Row[]): PlannedRec[] {
  return rows.map((r) => ({
    id: r.planif_id, date: r.date_prevue, slot: r.creneau_prevu, branch: br(r.agence, "paris"),
    customer_id: r.client_ref, customer_name: r.client_nom, equipment: r.equipement_id, type: r.type,
    priority: r.priorite, tech: r.technicien, status: r.statut, part_awaited: nz(r.piece_attendue),
    origin_id: nz(r.intervention_origine), dispatch_notes: r.notes_dispatch,
    src: { file: "interventions/interventions_planifiees.csv", key: r.planif_id },
  }));
}

export function planning(rows: Row[], since = SCHEDULE_SINCE): PlanningRec[] {
  return rows
    .filter((r) => r.date >= since)
    .map((r) => ({
      date: r.date, staff_id: r.matricule, status: r.statut, on_call: r.astreinte === "oui",
      src: { file: "rh/planning_techniciens.csv", key: `${r.date}:${r.matricule}` },
    }));
}

export function invoicesIdf(rows: Row[]): InvoiceRec[] {
  return rows.map((r) => ({
    id: r.numero, branch: "paris", date: normDate(r.date_facture), customer_id: r.client_ref, nature: r.nature,
    intervention_id: nz(r.intervention_id), contract_id: nz(r.contrat_id), amount_ht_cents: eurosToCents(r.montant_ht),
    amount_ttc_cents: eurosToCents(r.montant_ttc), due: normDate(r.date_echeance), paid: normDate(r.date_reglement),
    reminders: intOrNull(r.nb_relances), src: { file: "finance/factures_idf_sage.csv", key: r.numero },
  }));
}

export function invoicesLyon(rows: Row[]): InvoiceRec[] {
  return rows.map((r) => ({
    id: r["N° pièce"], branch: "lyon", date: normDate(r["Date"]), customer_id: r["Code client"],
    nature: r["Nature"].toLowerCase(), intervention_id: nz(r["Réf. bon"]), contract_id: null,
    amount_ht_cents: eurosToCents(r["Total HT"]), amount_ttc_cents: eurosToCents(r["Total TTC"]),
    due: normDate(r["Echéance"]), paid: normDate(r["Réglée le"]), reminders: intOrNull(r["Relances"]),
    src: { file: "finance/factures_lyon_ebp.csv", key: r["N° pièce"] },
  }));
}

export function parts(catalogue: Row[], stores: Row[]): PartRec[] {
  const stock = new Map(stores.map((s) => [s.ref, s]));
  return catalogue.map((c) => {
    const s = stock.get(c.ref);
    return {
      ref: c.ref, label: c.libelle, family: c.famille, brand: c.marque,
      buy_cents: eurosToCents(c.prix_achat_ht), sell_cents: eurosToCents(c.prix_vente_ht),
      stock_paris: s ? intOrNull(s.stock_gennevilliers) : null, stock_lyon: s ? intOrNull(s.stock_venissieux) : null,
      reorder_threshold: s ? intOrNull(s.seuil_reappro) : null,
      src: { file: "stock/catalogue_pieces.csv", key: c.ref, note: s ? "stock from stock/stock_magasins.csv" : undefined },
    };
  });
}

export function vehicleStock(rows: Row[]): VehicleStockRec[] {
  return rows.map((r) => ({
    tech: r.technicien, ref: r.ref, qty: intOrNull(r.quantite), kit_target: intOrNull(r.quantite_cible_kit),
    src: { file: "stock/stock_vehicules.csv", key: `${r.technicien}:${r.ref}` },
  }));
}

export function customersIdf(rows: Row[]): CustomerRec[] {
  return rows.map((r) => ({
    id: r.id_client, branch: "paris", name: r.raison_sociale, chain: nz(r.enseigne_groupe), segment: r.segment,
    postal: r.code_postal, city: r.ville, siret: normSiret(r.siret), created: normDate(r.date_creation),
    active: !/inactif|archiv|perdu/i.test(r.statut), credit_limit_cents: null,
    src: { file: "crm/clients_idf_sellsy.csv", key: r.id_client },
  }));
}

export function customersLyon(rows: Row[]): CustomerRec[] {
  return rows.map((r) => ({
    id: r["Code"], branch: "lyon", name: r["Nom"], chain: null, segment: r["Catégorie"], postal: r["CP"],
    city: r["Ville"], siret: normSiret(r["Siret"]), created: normDate(r["Date création"]),
    active: r["Actif"].toLowerCase() === "oui", credit_limit_cents: eurosToCents(r["Encours autorisé"]),
    src: { file: "crm/clients_lyon_ebp.csv", key: r["Code"] },
  }));
}

export function staff(rows: Row[]): StaffRec[] {
  return rows.map((r) => ({
    id: r.matricule, first_name: r.prenom, last_name: r.nom, initials: r.initiales, role: r.poste,
    service: r.service, site: r.site, branch: branchFromSite(r.site), manager: nz(r.manager),
    start: normDate(r.date_entree), end: normDate(r.date_sortie), contract: r.contrat, level: nz(r.niveau_technique),
    src: { file: "rh/salaries.csv", key: r.matricule },
  }));
}

export function contracts(rows: Row[]): ContractRec[] {
  return rows.map((r) => ({
    id: r.contrat_id, customer_id: r.client_ref, tier: r.formule, start: normDate(r.date_debut),
    renewal: r.reconduction, annual_cents: eurosToCents(r.prix_annuel_ht), machines: intOrNull(r.nb_equipements),
    end: normDate(r.date_fin), status: r.statut, last_renewal: normDate(r.dernier_renouvellement),
    src: { file: "contrats/contrats_maintenance.csv", key: r.contrat_id },
  }));
}

/** Raw file texts keyed by path under data/. */
export type RawFiles = Record<string, string>;
export const RAW_PATHS = [
  "commerce/devis.csv", "interventions/interventions_idf.csv", "interventions/interventions_lyon.csv",
  "interventions/interventions_planifiees.csv", "rh/planning_techniciens.csv", "finance/factures_idf_sage.csv",
  "finance/factures_lyon_ebp.csv", "stock/catalogue_pieces.csv", "stock/stock_magasins.csv",
  "stock/stock_vehicules.csv", "crm/clients_idf_sellsy.csv", "crm/clients_lyon_ebp.csv", "rh/salaries.csv",
  "contrats/contrats_maintenance.csv",
] as const;

const LYON_SEMICOLON = new Set(["crm/clients_lyon_ebp.csv", "finance/factures_lyon_ebp.csv", "interventions/interventions_lyon.csv"]);

export function buildIndex(raw: RawFiles): IndexFiles {
  const rows = (p: string) => parseCsv(raw[p] ?? "", LYON_SEMICOLON.has(p) ? ";" : ",");
  return {
    quotes: quotes(rows("commerce/devis.csv")),
    interventions: [...interventionsIdf(rows("interventions/interventions_idf.csv")), ...interventionsLyon(rows("interventions/interventions_lyon.csv"))],
    interventions_planned: planned(rows("interventions/interventions_planifiees.csv")),
    planning: planning(rows("rh/planning_techniciens.csv")),
    invoices: [...invoicesIdf(rows("finance/factures_idf_sage.csv")), ...invoicesLyon(rows("finance/factures_lyon_ebp.csv"))],
    parts: parts(rows("stock/catalogue_pieces.csv"), rows("stock/stock_magasins.csv")),
    vehicle_stock: vehicleStock(rows("stock/stock_vehicules.csv")),
    customers: [...customersIdf(rows("crm/clients_idf_sellsy.csv")), ...customersLyon(rows("crm/clients_lyon_ebp.csv"))],
    staff: staff(rows("rh/salaries.csv")),
    contracts: contracts(rows("contrats/contrats_maintenance.csv")),
  };
}

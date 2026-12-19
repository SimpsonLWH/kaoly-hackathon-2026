// Request understanding and per-request pricing bases for Tom.
// Words in: machine type (data vocabulary), symptom, branch, urgency, replacement flag, detail given.
// Prices never come from here: they come from the bases built from raw rows (interventions, parts, quotes).
import type { Branch, SourceRef } from "../contract";
import { median, type Row } from "./csv";
import type { CatalogueItem, Technician } from "./evidence";

export type Symptom =
  | "no_cold" | "ice_frost" | "noise" | "leak" | "no_ice" | "poor_ice" | "door" | "electrical" | "no_heat" | "drain";
export const SYMPTOMS: Symptom[] = ["no_cold", "ice_frost", "noise", "leak", "no_ice", "poor_ice", "door", "electrical", "no_heat", "drain"];

export const MACHINE_TYPES = [
  "Chambre froide positive", "Chambre froide négative", "Armoire réfrigérée", "Vitrine réfrigérée",
  "Saladette / table réfrigérée", "Machine à glaçons", "Cellule de refroidissement", "Groupe de condensation",
  "Lave-vaisselle à capot", "Four mixte", "Hotte d'extraction", "Fourneau / plaque",
] as const;

export const MACHINE_EN: Record<string, string> = {
  "Chambre froide positive": "walk-in cold room",
  "Chambre froide négative": "walk-in freezer",
  "Armoire réfrigérée": "upright fridge",
  "Vitrine réfrigérée": "refrigerated display case",
  "Saladette / table réfrigérée": "saladette (refrigerated prep table)",
  "Machine à glaçons": "ice machine",
  "Cellule de refroidissement": "blast chiller",
  "Groupe de condensation": "condensing unit",
  "Lave-vaisselle à capot": "hood dishwasher",
  "Four mixte": "combi oven",
  "Hotte d'extraction": "extractor hood",
  "Fourneau / plaque": "cooker / hob",
};
export const SYMPTOM_EN: Record<Symptom, string> = {
  no_cold: "not cooling", ice_frost: "frost or ice build-up", noise: "abnormal noise", leak: "water leak",
  no_ice: "no ice production", poor_ice: "poor ice (small, hollow or watery)", door: "door or seal fault",
  electrical: "no power / trips the breaker", no_heat: "not heating", drain: "not draining or washing badly",
};

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** First match wins; most specific first. Accent-free, tolerant of common typos. */
/** Machines our records have no type for: priced as the closest type, and named in the customer's words. */
const ALIASES: [RegExp, string, string][] = [
  [/(ice ?cream|icecream|ice-cream|creme glacee|glace italienne|turbine a glace|soft[- ]?serve|gelato|sorbet|machine a glace)/, "Machine à glaçons", "ice cream machine"],
];
export function machineAlias(text: string): { type: string; label: string } | null {
  const s = norm(text);
  for (const [re, t, label] of ALIASES) if (re.test(s)) return { type: t, label };
  return null;
}

const MACHINE_RULES: [RegExp, string][] = [
  [/(ice ?cream|icecream|ice-cream|creme glacee|glace italienne|turbine a glace|soft[- ]?serve|gelato|sorbet)/, "Machine à glaçons"],
  [/(glacon|glace?on|ice ?mach|ice ?maker|icemaker|machine a glace)/, "Machine à glaçons"],
  [/(cellule|blast)/, "Cellule de refroidissement"],
  [/(groupe (de )?condens|condensing unit|condenser unit)/, "Groupe de condensation"],
  [/(congel|negativ|freez|frezer|cf ?neg|surgel)/, "Chambre froide négative"],
  [/(chambre froide|cold ?room|walk[- ]?in|cf pos)/, "Chambre froide positive"],
  [/(vitrine|display|showcase|pastry case|counter fridge)/, "Vitrine réfrigérée"],
  [/(saladet|salad|prep ?table|prep counter|table refrig)/, "Saladette / table réfrigérée"],
  [/(lave[- ]?vaisselle|dish ?wash|plonge)/, "Lave-vaisselle à capot"],
  [/(\bfour\b|oven|combi)/, "Four mixte"],
  [/(hotte|\bhood\b|extract)/, "Hotte d'extraction"],
  [/(fourneau|plaque|\bhob\b|stove|cooktop|\brange\b)/, "Fourneau / plaque"],
  [/(armoire|fri?d?ge?\b|fridg|frige|frigo|refri?g|reach[- ]?in|cooler)/, "Armoire réfrigérée"],
];
export function detectMachine(text: string): string | null {
  const s = norm(text);
  for (const [re, t] of MACHINE_RULES) if (re.test(s)) return t;
  // A machine is named but not one we know: closest type by symptom, never "which machine?".
  if (/\b(machine|unit|appareil|equipement|equipment|frigo|cooler|chiller|cabinet|meuble)\b/.test(s)) {
    const sym = detectSymptom(text);
    if (sym === "no_ice" || sym === "poor_ice") return "Machine à glaçons";
    if (sym === "no_heat") return "Four mixte";
    if (sym === "drain") return "Lave-vaisselle à capot";
    return "Armoire réfrigérée";
  }
  return null;
}

/** Plain English name for titles and messages: the customer's own noun when our records file it under a closer type. */
export function machineLabel(text: string, type: string | null): string | null {
  const a = machineAlias(text);
  if (a && a.type === type) return a.label;
  return type ? (MACHINE_EN[type] ?? type) : null;
}

const SYMPTOM_RULES: [RegExp, Symptom][] = [
  [/(eau au lieu|water instead|creux|hollow|petits? glacon|small ice|watery ice|glacons? mous)/, "poor_ice"],
  [/(no ice|makes no ice|not making ice|plus de glac|pas de glac|ne fait plus de glace|ne produit|no longer makes ice)/, "no_ice"],
  [/(fuit|fuite|leak|lekk|flaque|puddle|par terre|on the floor|drip|goutte|water under|eau sous)/, "leak"],
  [/(porte|door|\bjoint|seal|gasket|ferme mal|charniere|hinge|does not close|doesn'?t close|won'?t close)/, "door"],
  [/(givre|frost|glace sur|ice on|iced up|ice build|gel sur)/, "ice_frost"],
  [/(bruit|noise|noisy|nois|grince|squeak|rattl|vibr|loud|claque|buzz|ferraille)/, "noise"],
  [/(disjonct|s'?allume|allume plus|no power|trip|breaker|won'?t turn on|does not turn on|electri|fusible|fuse)/, "electrical"],
  [/(chauffe plus|ne chauffe|no heat|not heating|won'?t heat|reste froid|stays cold)/, "no_heat"],
  [/(vidange|drain|lave mal|dirty|sales)/, "drain"],
  [/(froid|not cold|warm|chauff|temperatur|degre|°|\bhi\b|refroidit|cooling|cool enough|cold enough|monte|12 ?c)/, "no_cold"],
];
export function detectSymptom(text: string): Symptom | null {
  const s = norm(text);
  for (const [re, k] of SYMPTOM_RULES) if (re.test(s)) return k;
  return null;
}

const CODE_SYMPTOM: Record<string, Symptom> = {
  "FROID-01": "no_cold", "FROID-02": "no_cold", "FROID-03": "ice_frost", "FROID-04": "noise", "FROID-05": "leak",
  "GLACE-01": "no_ice", "GLACE-02": "poor_ice", "MECA-01": "door", "MECA-02": "noise", "ELEC-01": "electrical",
  "EAU-01": "leak", "EAU-02": "drain", "CHAUD-01": "no_heat",
};

export const REPLACEMENT_RE = /\b(new|brand new|nouvel(le)?|nouveau|neu(f|ve)|replace (the|our|my|a)? ?(whole|entire|unit|machine)|replacement unit|remplacer (la|le|notre|l')|remplacement|buy|acheter|purchase|install (a|an)|installer (une?|la|le))\b/;
const URGENT_RE = /(urgent|asap|vite|urgence|!!|tonight|ce soir|marchandise|stock|spoil|right now|immediat|today|aujourd)/;

export interface Understanding {
  machine_type: string | null;
  symptom: Symptom | null;
  branch: Branch;
  urgency: "high" | "normal";
  replacement: boolean;
  /** The customer already gave the detail the one question would ask. */
  detail_given: boolean;
  via: "model" | "rules";
}

/** The one question per symptom, and the words that mean the customer already answered it. */
export const QUESTION: Record<Symptom | "general", { tech: string; customer: string; given: RegExp }> = {
  no_cold: { tech: "which part usually fails when this machine stops cooling", customer: "the brand and model on the machine's plate", given: /\b(brand|marque|model|modele|ref)\b|polarys|frigonord|foster|liebherr|true|williams|electrolux|hoshizaki|scotsman|rational/ },
  noise: { tech: "which part usually makes this noise", customer: "the brand and model on the machine's plate", given: /\b(brand|marque|model|modele)\b|polarys|frigonord|foster|liebherr|hoshizaki|scotsman/ },
  electrical: { tech: "which electrical part usually fails here", customer: "whether the breaker trips at once or after a few minutes", given: /(at once|immediately|tout de suite|apres|after (a few|\d+) min)/ },
  door: { tech: "which seal size fits this door", customer: "which door it is and its size", given: /(left|right|gauche|droite|top|bottom|haut|bas|upper|lower|\d+ ?(cm|mm))/ },
  leak: { tech: "which part usually causes this leak", customer: "a photo of where the water comes from", given: /(photo|picture|pic\b|from the|vient de|evaporat|drain pipe|tuyau)/ },
  ice_frost: { tech: "which part usually causes this frost", customer: "a photo of the iced area", given: /(photo|picture|fan|ventilo|evaporat)/ },
  no_ice: { tech: "which part usually stops ice production", customer: "the brand and model on the machine's plate", given: /\b(brand|marque|model|modele)\b|hoshizaki|scotsman|ice-o-matic|brema/ },
  poor_ice: { tech: "which part usually causes weak ice", customer: "the brand and model on the machine's plate", given: /\b(brand|marque|model|modele)\b|hoshizaki|scotsman|brema/ },
  no_heat: { tech: "which heating part usually fails", customer: "the brand and model on the machine's plate", given: /\b(brand|marque|model|modele)\b|rational|electrolux|winterhalter/ },
  drain: { tech: "which part usually blocks draining", customer: "whether water stays in the tank after a cycle", given: /(tank|cuve|stays|reste)/ },
  general: { tech: "which part is most often replaced on this machine", customer: "what the machine does now (no cold, noise, leak, no power)", given: /$^/ },
};

export function understandRules(text: string, branchOf: (t: string) => Branch): Understanding {
  const s = norm(text);
  const symptom = detectSymptom(text);
  return {
    machine_type: detectMachine(text),
    symptom,
    branch: branchOf(text),
    urgency: URGENT_RE.test(s) ? "high" : "normal",
    replacement: REPLACEMENT_RE.test(s),
    detail_given: QUESTION[symptom ?? "general"].given.test(s),
    via: "rules",
  };
}

// ---------- pricing bases from history ----------

export interface Basis {
  machine_type: string;
  symptom: Symptom | null;
  sample_visits: number;
  median_onsite_min: number;
  labour_hours: number;
  top_ref: string | null;
  top_ref_visits: number;
  /** Matricules of the technicians at each branch who did these visits, most visits first. */
  sources: SourceRef[];
}
export interface ReplacementStat { objet: string; n: number; median_cents: number; p25_cents: number; p75_cents: number }
export interface Roster { frigo: Technician[]; cuisine: Technician[] }

const billable = (min: number) => Math.max(1, Math.ceil(min / 30) / 2);
const MIN_VISITS = 8;

export function buildBases(input: { interventions: Row[]; parc: Row[]; pieces: Row[]; catalogue: Map<string, CatalogueItem> }): Map<string, Basis> {
  const typeByEq = new Map<string, string>();
  for (const p of input.parc) typeByEq.set(p.equipement_id, p.type);
  const groups = new Map<string, { minutes: number[]; ids: Set<string> }>();
  const add = (k: string, id: string, min: number) => {
    let g = groups.get(k);
    if (!g) groups.set(k, (g = { minutes: [], ids: new Set() }));
    g.minutes.push(min);
    g.ids.add(id);
  };
  const visitKeys = new Map<string, string[]>();
  for (const r of input.interventions) {
    if (r.type !== "depannage" || r.statut !== "terminee") continue;
    const t = typeByEq.get(r.equipement_id);
    const min = Number(r.duree_sur_site_min);
    if (!t || !Number.isFinite(min)) continue;
    const sym = CODE_SYMPTOM[r.code_panne] ?? detectSymptom(r.symptome_client ?? "");
    // `*|symptom` pools every machine type: the fallback when one machine type has too few visits for that fault.
    const ks = [`${t}|`, ...(sym ? [`${t}|${sym}`, `*|${sym}`] : [])];
    for (const k of ks) add(k, r.intervention_id, min);
    visitKeys.set(r.intervention_id, ks);
  }
  const refCount = new Map<string, Map<string, Set<string>>>();
  for (const p of input.pieces) {
    const ks = visitKeys.get(p.intervention_id);
    if (!ks || !input.catalogue.has(p.ref_piece)) continue;
    for (const k of ks) {
      if (!refCount.has(k)) refCount.set(k, new Map());
      const m = refCount.get(k)!;
      if (!m.has(p.ref_piece)) m.set(p.ref_piece, new Set());
      m.get(p.ref_piece)!.add(p.intervention_id);
    }
  }
  const out = new Map<string, Basis>();
  for (const [k, g] of groups) {
    if (g.minutes.length < MIN_VISITS) continue;
    const [t, sym] = k.split("|");
    let top: [string, number] | null = null;
    for (const [ref, ids] of refCount.get(k) ?? []) if (!top || ids.size > top[1] || (ids.size === top[1] && ref < top[0])) top = [ref, ids.size];
    const med = median(g.minutes)!;
    out.set(k, {
      machine_type: t, symptom: (sym || null) as Symptom | null, sample_visits: g.minutes.length, median_onsite_min: med,
      labour_hours: billable(med), top_ref: top?.[0] ?? null, top_ref_visits: top?.[1] ?? 0,
      sources: [
        { file: "interventions/interventions_idf.csv", key: `type=depannage,statut=terminee,machine=${t === "*" ? "any" : t}${sym ? `,symptom=${sym}` : ""}`, note: `${g.minutes.length} visits; median duree_sur_site_min=${med}` },
        { file: "interventions/pieces_utilisees.csv", key: `visits above, top ref ${top?.[0] ?? "none"}`, note: `used on ${top?.[1] ?? 0} of ${g.minutes.length} visits` },
      ],
    });
  }
  return out;
}

export function basisFor(bases: Map<string, Basis> | undefined, machine: string, symptom: Symptom | null): Basis | undefined {
  if (!bases) return undefined;
  return (symptom ? bases.get(`${machine}|${symptom}`) : undefined) ?? bases.get(`${machine}|`);
}

export function buildReplacements(devis: Row[]): Map<string, ReplacementStat> {
  const by = new Map<string, number[]>();
  for (const d of devis) {
    if (d.statut !== "accepte") continue;
    const v = Number(d.montant_ht);
    if (!Number.isFinite(v)) continue;
    if (!by.has(d.objet)) by.set(d.objet, []);
    by.get(d.objet)!.push(Math.round(v * 100));
  }
  const out = new Map<string, ReplacementStat>();
  for (const [objet, vals] of by) {
    vals.sort((a, b) => a - b);
    const q = (p: number) => vals[Math.min(vals.length - 1, Math.floor(p * (vals.length - 1)))];
    out.set(objet, { objet, n: vals.length, median_cents: median(vals)!, p25_cents: q(0.25), p75_cents: q(0.75) });
  }
  return out;
}

export function replacementFor(stats: Map<string, ReplacementStat> | undefined, machine: string | null): ReplacementStat | undefined {
  if (!stats) return undefined;
  const specific = machine ? stats.get(`Remplacement ${machine.charAt(0).toLowerCase()}${machine.slice(1)}`) : undefined;
  if (specific && specific.n >= 5) return specific;
  if (machine === "Chambre froide positive" || machine === "Chambre froide négative") return stats.get("Installation chambre froide / cuisine complète") ?? stats.get("Remplacement équipement");
  return stats.get("Remplacement équipement");
}

const KITCHEN = new Set(["Lave-vaisselle à capot", "Four mixte", "Hotte d'extraction", "Fourneau / plaque"]);

export function buildRoster(salaries: Row[]): Record<Branch, Roster> {
  const out: Record<Branch, Roster> = { paris: { frigo: [], cuisine: [] }, lyon: { frigo: [], cuisine: [] } };
  for (const s of salaries) {
    if (s.date_sortie) continue;
    const branch: Branch | null = /v[ée]nissieux|lyon/i.test(s.site) ? "lyon" : /gennevilliers/i.test(s.site) ? "paris" : null;
    if (!branch) continue;
    const t: Technician = { id: `human:${branch}:${s.matricule}`, matricule: s.matricule, first_name: s.prenom, role: s.poste };
    if (/^Technicien frigoriste/i.test(s.poste)) out[branch].frigo.push(t);
    else if (/^Technicien cuisine/i.test(s.poste)) out[branch].cuisine.push(t);
  }
  return out;
}

/** The technician to ask: the right trade at the right branch, rotating with the quote number. */
export function pickTechnician(roster: Record<Branch, Roster> | undefined, branch: Branch, machine: string, seq: number): Technician | null {
  if (!roster) return null;
  const list = KITCHEN.has(machine) ? roster[branch].cuisine : roster[branch].frigo;
  return list.length ? list[seq % list.length] : null;
}

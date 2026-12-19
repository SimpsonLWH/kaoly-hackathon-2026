// One niche router for the AI employees. Each employee answers only its own niche and hands anything else to the
// right colleague in one sentence with a link. Request understanding is deterministic: keywords and patterns read
// filters (branch, month, customer type, ids, weekday, slot, brand, part family, top N, action) from the words.
// All numbers are computed by code from the data, never by a model.

export type Niche = "tom" | "billing" | "dispatch" | "parts" | "ask";

export const NICHE_ID: Record<Exclude<Niche, "ask">, string> = {
  tom: "emp_tom_01",
  billing: "emp_billing_01",
  dispatch: "emp_dispatch_01",
  parts: "emp_parts_01",
};
export const NICHE_NAME: Record<Exclude<Niche, "ask">, string> = {
  tom: "Tom",
  billing: "Billing chaser",
  dispatch: "Dispatch",
  parts: "Parts coordinator",
};
const NICHE_JOB: Record<Exclude<Niche, "ask">, string> = {
  tom: "repair quotes",
  billing: "invoices and payments",
  dispatch: "technician scheduling",
  parts: "parts and stock",
};

export function nicheOf(id: string): Exclude<Niche, "ask"> | null {
  return (Object.entries(NICHE_ID).find(([, v]) => v === id)?.[0] as Exclude<Niche, "ask"> | undefined) ?? null;
}

// Scored keywords, typo tolerant where cheap ("invoce", "overdeu", "techician"). Highest score wins.
const KEYWORDS: Record<Exclude<Niche, "ask">, RegExp[]> = {
  billing: [
    /\b(invo?i?c|invoce|factur|bill(ed|ing)?\b|unbill|unpaid|impay|overd[ue]+|en retard de paiement|relanc|reminder|payment|paiement|owe|doivent|dû|cash|chase|chasse|recouvr|encaiss|paid|payé)/i,
  ],
  dispatch: [
    /\b(sch?edul|planning|planif|tech?n?ician|technicien|slot|cr[ée]neau|booking|book\b|r[ée]serv|rendez-vous|calendar|calendrier|dispatch|agenda|double.?book|free\b|libre|dispo|available|move job|d[ée]placer|reschedul|who knows|qui conna[iî]t|skill|comp[ée]ten)/i,
  ],
  parts: [
    /\b(parts?\b|pi[èe]ces?\b|stock|warehouse|entrep[oô]t|magasin|spare|reorder|r[ée]appro|seuil|compres|door seal|joint|gasket|van stock|v[ée]hicule|wa?i?ting for (a |an )?(part|compres)|en attente de pi[èe]ce|catalog)/i,
  ],
  tom: [/\b(quote|quotation|devis|repair|r[ée]par|broken|broke|breakdown|panne|not cooling|ne marche|leak|fuite)/i],
};

/** The niche a request belongs to, or "ask" when none fits. */
export function classify(text: string): Niche {
  let best: Niche = "ask";
  let bestScore = 0;
  for (const [n, rules] of Object.entries(KEYWORDS) as [Exclude<Niche, "ask">, RegExp[]][]) {
    let score = 0;
    for (const r of rules) score += (text.match(new RegExp(r.source, "gi")) ?? []).length;
    // "Which jobs wait for a compressor?" is parts even though "jobs" sounds like dispatch.
    if (n === "parts" && /wa?i?ting for|en attente de|attendent/i.test(text) && /compres|part|pi[èe]ce|joint|seal/i.test(text)) score += 2;
    if (score > bestScore) {
      best = n;
      bestScore = score;
    }
  }
  return best;
}

export function isFrench(text: string): boolean {
  return /\b(que|tu|vous|bonjour|salut|aide|le|la|les|des|qui|quel|quelle|quels|combien|est-ce|avons|pour|nous|sont|pas|une|du|jeudi|vendredi|matin|factur|pi[èe]ce)\b/i.test(text);
}

/** The one-sentence hand-off to the colleague whose niche the words name. */
export function handoff(from: Exclude<Niche, "ask">, to: Niche, fr: boolean): string {
  if (to === "ask") {
    return fr
      ? `Ce n'est pas mon domaine : je m'occupe de ${frJob(from)}. Posez la question à l'entreprise [ici](/home).`
      : `That is outside my job: I handle ${NICHE_JOB[from]}. Ask the company [here](/home).`;
  }
  const link = `/team/employee/${NICHE_ID[to]}`;
  return fr
    ? `C'est le travail de ${NICHE_NAME[to]} (${frJob(to)}). Demandez-lui [ici →](${link})`
    : `That's ${NICHE_NAME[to]}'s job (${NICHE_JOB[to]}). Ask them [here →](${link})`;
}

const frJob = (n: Exclude<Niche, "ask">) => ({ tom: "les devis de réparation", billing: "les factures et paiements", dispatch: "le planning des techniciens", parts: "les pièces et le stock" })[n];

// ---- Filters read from the words ----

export interface Filters {
  branch: "paris" | "lyon" | null;
  month: number | null; // 1-12
  year: number | null;
  segment: string | null; // canonical customer type key
  ids: string[]; // visit, invoice, planned job or part refs named in the words
  top: number | null;
  weekday: number | null; // 0 Sunday .. 6 Saturday
  slot: "morning" | "afternoon" | null;
  brand: string | null;
  family: string | null; // part family code
  equipment: string | null; // equipment type word (French, as in the data)
  minEuros: number | null;
  act: boolean; // the words ask to do something (chase, draft, book, move)
}

const MONTHS: [RegExp, number][] = [
  [/\b(jan(uary|vier)?)\b/i, 1], [/\b(feb(ruary)?|f[ée]v(rier)?)\b/i, 2], [/\b(march|mars)\b/i, 3], [/\b(apr(il)?|avril)\b/i, 4],
  [/\b(may|mai)\b/i, 5], [/\b(june|juin)\b/i, 6], [/\b(july|juillet)\b/i, 7], [/\b(aug(ust)?|ao[uû]t)\b/i, 8],
  [/\b(sep(t(ember)?)?|septembre)\b/i, 9], [/\b(oct(ober|obre)?)\b/i, 10], [/\b(nov(ember|embre)?)\b/i, 11], [/\b(dec(ember)?|d[ée]cembre)\b/i, 12],
];
const DAYS: [RegExp, number][] = [
  [/\b(monday|lundi)\b/i, 1], [/\b(tuesday|mardi)\b/i, 2], [/\b(wednesday|mercredi)\b/i, 3], [/\b(thursday|thurs?day|jeudi)\b/i, 4],
  [/\b(friday|vendredi)\b/i, 5], [/\b(saturday|samedi)\b/i, 6],
];
/** Customer types as the CRM names them (Paris segment, Lyon category), matched loosely. */
export const SEGMENTS: [RegExp, string, string][] = [
  [/\b(restaurant chains?|cha[iî]nes? de restaurants?|chains?|cha[iî]nes?|groupes?)\b/i, "chain", "restaurant chains"],
  [/\b(fast food|restauration rapide|quick service)\b/i, "rapide", "fast food"],
  [/\b(hotels?|h[ôo]tels?)\b/i, "hotel", "hotels"],
  [/\b(bakery|bakeries|boulanger\w*)\b/i, "boulangerie", "bakeries"],
  [/\b(caf[ée]s?|bars?|brasseries?)\b/i, "cafe", "cafés and bars"],
  [/\b(caterers?|traiteurs?)\b/i, "traiteur", "caterers"],
  [/\b(canteens?|collective|collectives?|cantines?)\b/i, "collective", "canteens"],
  [/\b(shops?|sup[ée]rettes?|grocer\w*)\b/i, "superette", "food shops"],
  [/\b(restaurants?)\b/i, "restaurant", "restaurants"],
];
const BRANDS = ["Frigonord", "Glacéo", "Inoxa", "Kalda", "Polarys", "Thermaline", "Vulcane", "Liebherr", "Hoshizaki", "Electrolux", "Rational", "Foster"];
const FAMILIES: [RegExp, string, string][] = [
  [/\b(compres\w*)\b/i, "COMP", "compressor"],
  [/\b(door seals?|joints?( de porte)?|gaskets?)\b/i, "JOINT", "door seal"],
  [/\b(fans?|ventilat\w*)\b/i, "VENT", "fan"],
  [/\b(thermostats?|regulat\w*|r[ée]gulat\w*|controllers?)\b/i, "REGUL", "controller"],
  [/\b(probes?|sondes?|sensors?)\b/i, "SONDE", "probe"],
  [/\b(filters?|filtres?)\b/i, "FILTR", "filter"],
  [/\b(capacitors?|condensateurs?)\b/i, "CONDO", "capacitor"],
  [/\b(solenoid|[ée]lectrovannes?)\b/i, "ELECV", "solenoid valve"],
  [/\b(expansion valves?|d[ée]tendeurs?)\b/i, "DETEN", "expansion valve"],
  [/\b(gas|refrigerant|fluides?)\b/i, "FLUID", "refrigerant"],
  [/\b(hinges?|charni[èe]res?)\b/i, "CHARN", "hinge"],
  [/\b(contactors?|contacteurs?)\b/i, "CONTA", "contactor"],
];
const EQUIPMENT: [RegExp, string][] = [
  [/\b(ice machines?|machines? [àa] gla[çc]ons|ice makers?)\b/i, "Machine à glaçons"],
  [/\b(freezers?|cong[ée]lateurs?|chambres? froides? n[ée]gatives?|cold rooms? negative)\b/i, "Chambre froide négative"],
  [/\b(cold rooms?|chambres? froides?)\b/i, "Chambre froide positive"],
  [/\b(dishwashers?|lave-vaisselle)\b/i, "Lave-vaisselle à capot"],
  [/\b(ovens?|fours?)\b/i, "Four mixte"],
  [/\b(hoods?|hottes?)\b/i, "Hotte d'extraction"],
  [/\b(display (cases?|fridges?)|vitrines?)\b/i, "Vitrine réfrigérée"],
  [/\b(fridges?|frigos?|armoires?)\b/i, "Armoire réfrigérée"],
  [/\b(blast chillers?|cellules?)\b/i, "Cellule de refroidissement"],
  [/\b(saladettes?|prep tables?)\b/i, "Saladette / table réfrigérée"],
  [/\b(condensing units?|groupes? de condensation)\b/i, "Groupe de condensation"],
];

const NUM_WORDS: Record<string, number> = { three: 3, five: 5, ten: 10, trois: 3, cinq: 5, dix: 10, twenty: 20, vingt: 20 };

export function readFilters(text: string): Filters {
  const t = text;
  const branch = /\b(lyon|v[ée]nissieux)\b/i.test(t) ? "lyon" : /\b(paris|idf|[îi]le-de-france|gennevilliers)\b/i.test(t) ? "paris" : null;
  const month = MONTHS.find(([r]) => r.test(t))?.[1] ?? null;
  const year = Number(/\b(202[4-7])\b/.exec(t)?.[1]) || null;
  const segment = SEGMENTS.find(([r]) => r.test(t))?.[1] ?? null;
  const ids = [...t.matchAll(/\b(INT-IDF-\d{4}-\d{3,6}|LY\d{2}-\d{3,5}|FA\d{4}-\d{4,7}|LY-F\d{4}-\d{3,6}|PLAN-\d{4}-\d{3,5}|[A-Z]{3,6}-[A-Z]{3}-\d{3})\b/gi)].map((m) => m[1].toUpperCase());
  const topM = /\b(?:top|biggest|largest|first|plus gros\w*|premi[èe]res?)\s+(\d{1,3}|three|five|ten|twenty|trois|cinq|dix|vingt)\b/i.exec(t) ?? /\b(\d{1,3}|three|five|ten|trois|cinq|dix)\s+(?:biggest|largest|plus gros\w*)\b/i.exec(t);
  const top = topM ? Number(topM[1]) || NUM_WORDS[topM[1].toLowerCase()] || null : null;
  const weekday = DAYS.find(([r]) => r.test(t))?.[1] ?? null;
  const slot = /\b(morning|matin|am\b)/i.test(t) ? "morning" : /\b(afternoon|apr[eè]s-midi|pm\b)/i.test(t) ? "afternoon" : null;
  const brand = BRANDS.find((b) => new RegExp(`\\b${b.normalize("NFD").replace(/[̀-ͯ]/g, "").slice(0, 5)}`, "i").test(t.normalize("NFD").replace(/[̀-ͯ]/g, ""))) ?? null;
  const family = FAMILIES.find(([r]) => r.test(t))?.[1] ?? null;
  const equipment = EQUIPMENT.find(([r]) => r.test(t))?.[1] ?? null;
  const minM = /\b(?:over|above|more than|plus de|sup[ée]rieur[es]* [àa])\s*€?\s*(\d[\d\s,.]*)\s*(k|€|eur)?/i.exec(t);
  const minEuros = minM ? Number(minM[1].replace(/[\s,]/g, "")) * (minM[2]?.toLowerCase() === "k" ? 1000 : 1) || null : null;
  const act = /\b(chase|send|draft|remind|relance[rz]?|r[ée]dige|pr[ée]pare|book|r[ée]serve[rz]?|move|d[ée]place[rz]?|reschedul|schedule it|plan it|order|commande[rz]?)\b/i.test(t);
  return { branch, month, year, segment, ids, top, weekday, slot, brand, family, equipment, minEuros, act };
}

export const familyName = (code: string | null) => FAMILIES.find(([, c]) => c === code)?.[2] ?? code ?? "";
export const segmentName = (key: string | null) => SEGMENTS.find(([, k]) => k === key)?.[2] ?? key ?? "";
export const MONTH_EN = ["", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const MONTH_FR = ["", "janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

export const eur = (cents: number) => `€${(cents / 100).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** A niche answer: markdown text and the data files it was computed from. */
export interface NicheAnswer {
  text: string;
  sources: { file: string; key: string }[];
  handoff?: Niche;
}

/** Greetings, "help", "who are you", "what do you do" and other vague asks: the employee introduces itself. */
export const INTRO_RE =
  /^\s*(hi|hello|hey|yo|bonjour|salut|coucou|help|aide|\?+|what (do|can|could) you do|what('?s| is) your (job|role)|who are you|what are you|how (can|could) you help|what can i ask|qu(e|'est-ce que) (fais|faites)[- ](tu|vous)|tu fais quoi|vous faites quoi|qui es[- ]tu|qui [êe]tes[- ]vous|que peux[- ]tu faire|aide[- ]moi)\b/i;

export function isIntro(text: string): boolean {
  const t = text.trim();
  return INTRO_RE.test(t) || t.length === 0;
}

/** A suggested question, as a chip the screen renders: clicking it asks that employee. */
export const chip = (niche: Exclude<Niche, "ask">, text: string) => `[${text}](/home#act=${encodeURIComponent(`ask:${niche}:${text}`)})`;

// Parts coordinator's answers to any parts request, from the catalogue, warehouse stock, van stock and planned jobs.
// Availability is only claimed with a stock record behind it; a stock record is not a shelf check.
import { parseNumber } from "./csv";
import { FILES, normalizeRef, summarize } from "./match";
import { loadTables } from "./runtime";
import { familyName, readFilters, type NicheAnswer } from "../speech/niche";

const COL = { paris: "stock_gennevilliers", lyon: "stock_venissieux" } as const;
const SRC_CAT = { file: FILES.catalogue, key: "ref, libelle, famille, marque" };
const SRC_WH = { file: FILES.warehouse, key: "stock_gennevilliers, stock_venissieux, seuil_reappro" };
const SRC_VAN = { file: FILES.vans, key: "technicien, ref, quantite" };
const SRC_PLAN = { file: FILES.planned, key: "statut=en_attente_piece, piece_attendue" };

export function partsAnswer(question: string, fr: boolean): NicheAnswer {
  const f = readFilters(question);
  const t = loadTables();
  const q = question;
  const wh = new Map(t.warehouse.map((r) => [normalizeRef(r.ref), r]));
  const qty = (ref: string, col: string) => parseNumber(wh.get(normalizeRef(ref))?.[col]) ?? 0;
  const vanQty = (ref: string) => t.vans.filter((v) => normalizeRef(v.ref) === normalizeRef(ref)).reduce((n, v) => n + (parseNumber(v.quantite) ?? 0), 0);
  const famOk = (r: { ref?: string; famille?: string }) => !f.family || (r.famille ?? "").toUpperCase() === f.family || (r.ref ?? "").toUpperCase().startsWith(`${f.family}-`);

  // Jobs waiting for a part (optionally a family or branch).
  if (/wa?i?ting|wait for|attend|bloqu|blocked|en attente/i.test(q)) {
    const s = summarize(t.planned, t);
    const cat = new Map(t.catalogue.map((r) => [normalizeRef(r.ref), r]));
    const rows = s.matches.filter((m) => {
      if (f.branch && (m.job.agence.toLowerCase().startsWith("v") ? "lyon" : "paris") !== f.branch) return false;
      if (f.family) {
        const c = cat.get(m.job.part_key);
        if (!famOk({ ref: m.job.part_ref, famille: c?.famille })) return false;
      }
      return true;
    });
    const inStock = rows.filter((m) => m.status === "in_branch_stock").length;
    const lines = rows.slice(0, f.top ?? 8).map((m) => `| ${m.job.planif_id} | ${m.job.date} | ${m.job.agence} | ${m.part_label ?? m.job.part_ref} | ${m.status === "in_branch_stock" ? `${m.warehouse_qty} in stock` : m.status === "no_stock_found" ? "none in stock" : "check"} |`);
    const what = f.family ? (fr ? ` (${familyName(f.family)})` : ` for a ${familyName(f.family)}`) : "";
    return {
      text: [
        fr ? `**${rows.length} interventions attendent une pièce${what} · ${inStock} l'ont en stock à l'agence**` : `**${rows.length} jobs waiting${what || " for a part"} · ${inStock} have it in branch stock**`,
        "",
        fr ? "| Intervention | Date | Agence | Pièce | Stock |" : "| Job | Date | Branch | Part | Stock |",
        "| --- | --- | --- | --- | --- |",
        ...lines,
        "",
        fr ? "Un relevé de stock n'est pas un contrôle physique : vérifier l'étagère avant d'enlever la pièce." : "A stock record is not a shelf check: check the shelf before pickup.",
      ].join("\n"),
      sources: [SRC_PLAN, SRC_WH, SRC_CAT],
    };
  }

  // Below reorder level.
  if (/reorder|r[ée]appro|seuil|below|low stock|sous le|en dessous|running low|rupture/i.test(q)) {
    const cols = f.branch ? [f.branch] : (["paris", "lyon"] as const);
    const cat = new Map(t.catalogue.map((r) => [normalizeRef(r.ref), r]));
    const low = t.warehouse
      .flatMap((r) => cols.map((b) => ({ r, b, have: parseNumber(r[COL[b]]) ?? 0, min: parseNumber(r.seuil_reappro) ?? 0 })))
      .filter((x) => x.min > 0 && x.have < x.min && famOk({ ref: x.r.ref, famille: cat.get(normalizeRef(x.r.ref))?.famille }))
      .sort((a, b) => a.have - a.min - (b.have - b.min));
    const lines = low.slice(0, f.top ?? 8).map((x) => `| ${cat.get(normalizeRef(x.r.ref))?.libelle ?? x.r.ref} | ${x.b === "lyon" ? "Lyon" : "Paris"} | ${x.have} | ${x.min} |`);
    const where = f.branch ? (f.branch === "lyon" ? " in Lyon" : " in Paris") : "";
    return {
      text: [
        fr ? `**${low.length} références sous le seuil de réappro${where.replace(" in", " à")}**` : `**${low.length} parts below reorder level${where}**`,
        "",
        fr ? "| Pièce | Agence | En stock | Seuil |" : "| Part | Branch | In stock | Reorder at |",
        "| --- | --- | --- | --- |",
        ...lines,
        "",
        fr ? "Aucune commande fournisseur n'est passée." : "No supplier order is placed.",
      ].join("\n"),
      sources: [SRC_WH, SRC_CAT],
    };
  }

  // A part: by ref, or by family and brand. Where is it, do we have it.
  const refs = f.ids.filter((x) => /^[A-Z]{3,6}-[A-Z]{3}-\d{3}$/.test(x));
  let hits = t.catalogue.filter((r) => (refs.length ? refs.includes(normalizeRef(r.ref)) : famOk(r) && (!f.brand || !r.marque || r.marque.toLowerCase() === f.brand.toLowerCase())));
  if (!refs.length && !f.family && !f.brand) hits = [];
  if (f.brand && !hits.length) {
    const brands = [...new Set(t.catalogue.map((r) => r.marque).filter(Boolean))].sort().join(", ");
    return {
      text: fr
        ? `Le catalogue n'a aucune pièce ${f.brand}${f.family ? ` (${familyName(f.family)})` : ""}. Marques au catalogue : ${brands}. Je ne peux pas confirmer de disponibilité sans référence.`
        : `The catalogue lists no ${f.brand} part${f.family ? ` of type ${familyName(f.family)}` : ""}. Brands in the catalogue: ${brands}. I cannot confirm availability without a part on record.`,
      sources: [SRC_CAT],
    };
  }
  if (hits.length) {
    const rows = hits
      .map((r) => ({ r, p: qty(r.ref, COL.paris), l: qty(r.ref, COL.lyon), v: vanQty(r.ref) }))
      .sort((a, b) => b.p + b.l + b.v - (a.p + a.l + a.v));
    const lines = rows.slice(0, f.top ?? 8).map((x) => `| ${x.r.libelle} | ${x.r.ref} | ${x.p} | ${x.l} | ${x.v} |`);
    const total = rows.reduce((n, x) => n + x.p + x.l + x.v, 0);
    const universal = Boolean(f.brand) && rows.every((x) => !x.r.marque);
    return {
      text: [
        universal ? (fr ? `Aucune référence propre à ${f.brand} au catalogue. Ces pièces universelles se choisissent à la taille :` : `No ${f.brand}-specific ref in the catalogue. These universal parts are picked by size:`) : "",
        fr ? `**${rows.length} références trouvées · ${total} unités au stock (magasins et véhicules)**` : `**${rows.length} matching parts · ${total} units on record (warehouses and vans)**`,
        "",
        fr ? "| Pièce | Réf. | Paris | Lyon | Véhicules |" : "| Part | Ref | Paris | Lyon | Vans |",
        "| --- | --- | --- | --- | --- |",
        ...lines,
        "",
        fr ? "Relevés de stock sans horodatage : vérifier l'étagère avant d'enlever la pièce." : "Stock files carry no timestamp: check the shelf before pickup.",
      ].join("\n").replace(/\n{3,}/g, "\n\n").trim(),
      sources: [SRC_CAT, SRC_WH, SRC_VAN],
    };
  }

  // Default: the blocked-parts picture.
  const s = summarize(t.planned, t);
  return {
    text: [
      fr ? `**${s.awaiting_count} interventions attendent une pièce · ${s.in_branch_stock_count} l'ont en stock à l'agence**` : `**${s.awaiting_count} jobs waiting for a part · ${s.in_branch_stock_count} have it in branch stock**`,
      "",
      `- ${fr ? "À vérifier" : "Needs a check"}: ${s.candidate_count}`,
      `- ${fr ? "Aucun stock" : "No stock found"}: ${s.no_stock_count}`,
      "",
      fr ? "Demandez-moi une pièce (marque, type ou référence), ce qui est sous le seuil de réappro, ou quelles interventions attendent un compresseur." : "Ask me for a part (brand, type or ref), what is below reorder level, or which jobs wait for a compressor.",
    ].join("\n"),
    sources: [SRC_PLAN, SRC_WH],
  };
}

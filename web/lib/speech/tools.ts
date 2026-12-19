// Results for the realtime agent's tools. Each one runs Tom's real pipeline for the caller's session.
// The agent model only rephrases "say"; numbers come from here.
import { accept, getCaseView, intakeBakery, keys, type CaseView, type TomDeps } from "../tom/machine";
import { statusText, type Lang } from "./reply";
import type { ToolName } from "./agent";

export interface ToolResult {
  ok: boolean;
  say: string;
  case_id: string | null;
  case_code: string | null;
  quote_state: string | null;
  total_eur_excl_vat: number | null;
  approved_by_human: boolean;
  demo_notice: string;
}

const DEMO = "Nothing is sent to a technician and nothing is charged.";

function result(v: CaseView | null, say: string, ok = true): ToolResult {
  return {
    ok,
    say,
    case_id: v?.case.id ?? null,
    case_code: v?.meta.case_code ?? null,
    quote_state: v?.quote.state ?? null,
    total_eur_excl_vat: v && v.quote.lines.length ? v.quote.value_cents / 100 : null,
    approved_by_human: Boolean(v && ["approved", "sent", "accepted", "booked"].includes(v.quote.state)),
    demo_notice: DEMO,
  };
}

export async function runTool(deps: TomDeps, sessionId: string, name: ToolName, lang: Lang): Promise<ToolResult> {
  const caseId = await deps.store.get<string>(keys.sessionCase(sessionId));
  const v = caseId ? await getCaseView(deps.store, caseId) : null;
  const fr = lang === "fr";
  switch (name) {
    case "start_repair_case": {
      const r = await intakeBakery(deps, sessionId);
      if (!r.ok) return result(null, fr ? "Je n'ai pas pu ouvrir le dossier." : "I could not open the case.", false);
      return result(r.view, statusText(r.view, lang));
    }
    case "get_quote_status":
      if (!v) return result(null, fr ? "Aucun dossier pour l'instant. Dites-moi ce qui est en panne." : "No case yet. Tell me what has broken down.", false);
      return result(v, statusText(v, lang));
    case "accept_quote": {
      if (!v) return result(null, fr ? "Aucun devis à accepter." : "There is no quote to accept.", false);
      const r = await accept(deps, v.case.id, { via: "button" });
      if (r.ok) return result(r.view, statusText(r.view, lang));
      const now = r.view ?? v;
      return result(now, (fr ? "Le devis n'est pas encore envoyé, il ne peut pas être accepté. " : "The quote is not sent yet, so it cannot be accepted. ") + statusText(now, lang), false);
    }
  }
}

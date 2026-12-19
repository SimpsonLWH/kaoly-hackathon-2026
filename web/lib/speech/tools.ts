// Results for the realtime agent's tools. Each one runs the real pipeline of the AI employee who owns it, for the
// caller's session. The agent model only rephrases "say"; numbers come from here. "employee" names who answered,
// so the call dialog shows that employee's face and name.
import { getCaseView, intakeRequest, keys, type CaseView, type TomDeps } from "../tom/machine";
import { quoteCard, statusText, type Lang } from "./reply";
import type { ToolName } from "./agent";
import { askCompany, blockedParts, dispatchStatus, findBottlenecks, hireForBottleneckTurn, hirePartsCoordinator, teamResult, unbilledVisits, type TeamResult } from "./team";
import { keyFromRole } from "../askhire/service";

export interface ToolResult extends TeamResult {
  case_id: string | null;
  case_code: string | null;
  quote_state: string | null;
  total_eur_excl_vat: number | null;
  approved_by_human: boolean;
}

export interface ToolArgs {
  question?: string;
  description?: string;
  /** The person's last words in the call, as transcribed. */
  utterance?: string;
  confirmed?: boolean;
  role?: string;
}

function withCase(r: TeamResult, v: CaseView | null, lang: Lang): ToolResult {
  return {
    ...r,
    card: r.card ?? (v ? quoteCard(v, lang) : null),
    case_id: v?.case.id ?? null,
    case_code: v?.meta.case_code ?? null,
    quote_state: v?.quote.state ?? null,
    total_eur_excl_vat: v && v.quote.lines.length ? v.quote.value_cents / 100 : null,
    approved_by_human: Boolean(v && ["approved", "sent", "accepted", "booked"].includes(v.quote.state)),
  };
}

export async function runTool(deps: TomDeps, sessionId: string, name: ToolName, lang: Lang, args: ToolArgs = {}): Promise<ToolResult> {
  const fr = lang === "fr";
  switch (name) {
    case "start_repair_quote": {
      const said = (args.utterance ?? "").trim();
      const summary = (args.description ?? "").trim();
      // The person's own words first: the agent's summary can drop the machine ("ice cream machine" -> "no ice").
      const text = said && !said.toLowerCase().includes(summary.toLowerCase()) ? `${said}. ${summary}` : said || summary;
      const r = await intakeRequest(deps, sessionId, text, { channel: "voice" });
      if (!r.ok) return withCase(teamResult("tom", fr ? "Je n'ai pas pu ouvrir le dossier." : "I could not open the case.", lang, false), null, lang);
      return withCase(teamResult("tom", statusText(r.view, lang), lang), r.view, lang);
    }
    case "quote_status": {
      const caseId = await deps.store.get<string>(keys.sessionCase(sessionId));
      const v = caseId ? await getCaseView(deps.store, caseId) : null;
      if (!v) return withCase(teamResult("tom", fr ? "Aucun devis pour l'instant. Dites-moi ce qui est en panne." : "No quote yet. Tell me what has broken down.", lang, false), null, lang);
      return withCase(teamResult("tom", statusText(v, lang), lang), v, lang);
    }
    case "ask_company":
      return withCase(await askCompany(String(args.question ?? args.description ?? ""), lang), null, lang);
    case "unbilled_visits":
      return withCase(await unbilledVisits(sessionId, lang), null, lang);
    case "dispatch_status":
      return withCase(await dispatchStatus(sessionId, lang), null, lang);
    case "blocked_parts":
      return withCase(await blockedParts(lang), null, lang);
    case "hire_parts_coordinator":
      return withCase(await hirePartsCoordinator(sessionId, args.confirmed === true, lang), null, lang);
    case "find_bottlenecks":
      return withCase(await findBottlenecks(lang), null, lang);
    case "hire_for_bottleneck": {
      const key = keyFromRole(args.role);
      if (!key) return withCase(teamResult("tom", fr ? "Quel rôle : pièces, garanties ou renouvellements ?" : "Which role: parts, warranty or renewals?", lang, false), null, lang);
      return withCase(await hireForBottleneckTurn(key, args.confirmed === true, lang), null, lang);
    }
  }
}

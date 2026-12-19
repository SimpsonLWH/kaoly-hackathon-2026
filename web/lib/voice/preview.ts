// Preview: one sample message from Tom in the chosen voice, built from the same facts and templates Tom uses.
import type { Store } from "../contract";
import { detectBranch, detectMachineType } from "../tom/evidence";
import type { Llm } from "../tom/llm";
import { BAKERY_REQUEST, getCaseView, keys, lineTotal, quoteLines } from "../tom/machine";
import type { TomData } from "../tom/evidence";
import { getVoice, voiceStyle } from "./profile";

export type TextKind = "chase" | "cover_note" | "customer_reply";
export const TEXT_KINDS: TextKind[] = ["chase", "cover_note", "customer_reply"];

const euros = (cents: number) => `€${(cents / 100).toFixed(2)}`;

/** Facts for the preview: the visitor's own Tom quote when one exists, else the bakery demo quote. */
async function previewFacts(store: Store, data: TomData, sid: string | null) {
  const caseId = sid ? await store.get<string>(keys.sessionCase(sid)) : null;
  const view = caseId ? await getCaseView(store, caseId) : null;
  if (view && view.quote.value_cents > 0) {
    return { machine: view.meta.machine_type ?? "machine", value_cents: view.quote.value_cents, part: null as string | null, source: "your_case" as const };
  }
  const machine = detectMachineType(BAKERY_REQUEST) ?? "machine";
  const profile = data.profiles.get(machine);
  const branch = detectBranch(BAKERY_REQUEST) ?? "paris";
  const lines = profile ? quoteLines(data, branch, profile, profile.top_ref) : [];
  return { machine, value_cents: lines.reduce((s, l) => s + lineTotal(l), 0), part: profile?.top_family ?? null, source: "demo" as const };
}

export async function preview(o: { store: Store; data: TomData; llm: Llm; sid: string | null; employeeId: string; kind: TextKind }) {
  const f = await previewFacts(o.store, o.data, o.sid);
  const style = await voiceStyle(o.store, o.sid, o.employeeId);
  const profile = await getVoice(o.store, o.sid, o.employeeId);
  const total = euros(f.value_cents);
  let text: string;
  if (o.kind === "chase") {
    const fallback = `Hi, a customer reports: "${f.machine}" down. Past jobs on this machine type mostly needed a part from family ${f.part ?? "unknown"}. Which reference should I quote?`;
    text = await o.llm.phrase("chase", { technician_first_name: "colleague", machine_type: f.machine, likely_part: f.part ?? "unknown", question: "Which exact part reference should the quote use?" }, fallback, style);
  } else {
    // customer_reply and cover_note both go to the customer with the quote facts; Tom only phrases cover notes today.
    const fallback = `Here is a demo quote for your ${f.machine}: ${total} excl. VAT. Reply "I accept" to go ahead. This is a demo quote, not a commercial offer.`;
    text = await o.llm.phrase("cover_note", { machine_type: f.machine, total_excl_vat: total, how_to_accept: 'reply "I accept"', disclaimer: "Demo quote, not a commercial offer" }, fallback, style);
  }
  return {
    employee_id: o.employeeId, text_kind: o.kind, text,
    voice: { id: profile.id, label: profile.label, source: profile.source, via: profile.via },
    facts: { machine_type: f.machine, total_excl_vat: o.kind === "chase" ? null : total, value_cents: o.kind === "chase" ? null : f.value_cents, from: f.source },
  };
}

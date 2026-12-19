// The threads this browser talks in, wired to the Brévane API:
// - the three AI employee threads (Billing chaser, Dispatch, Parts coordinator) show live data from their APIs,
// - "Ask the company" threads answer from the wiki (POST /api/wiki/ask) with citations,
// - the home composer routes a request to the right AI employee with a fixed keyword list (FR + EN), no model call,
// - action links in a message (approve, reject, accept, hire) call the API.
//
// Words typed in this browser are kept in memory for the session only. The API keeps the real records.

type Any = any; // biome-ignore lint/suspicious/noExplicitAny: API answers are read field by field.
type Args = Record<string, unknown>;

async function getJson(path: string): Promise<Any> {
  const res = await fetch(path, { credentials: "include", headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res.json();
}

async function postJson(path: string, body: unknown = {}): Promise<Any> {
  const res = await fetch(path, {
    method: "POST",
    credentials: "include",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json?.ok === false) throw new Error(json?.error ?? json?.reason ?? `${path}: ${res.status}`);
  return json;
}

const eur = (cents: number | null | undefined) =>
  cents === null || cents === undefined
    ? "n/a"
    : (cents / 100).toLocaleString("en-IE", { style: "currency", currency: "EUR" });

const origin = () => (typeof location === "undefined" ? "" : location.origin);

/** An app link a message can hold: SafeLink opens it in this tab. */
export const appLink = (path: string) => `${origin()}${path}`;

/** An action link: SafeLink runs the action instead of opening a page. */
export const actionLink = (action: string) => `${origin()}/home#act=${encodeURIComponent(action)}`;

// ---- Who takes a request ----

export type Employee = "tom" | "billing" | "dispatch" | "parts" | "ask";

export const EMPLOYEE_NAME: Record<Employee, string> = {
  tom: "Tom",
  billing: "Billing chaser",
  dispatch: "Dispatch",
  parts: "Parts coordinator",
  ask: "Ask the company",
};

const EMPLOYEE_ID: Record<Employee, string | undefined> = {
  tom: "emp_tom_01",
  billing: "emp_billing_01",
  dispatch: "emp_dispatch_01",
  parts: "emp_parts_01",
  ask: undefined,
};

export const GUIDE_THREAD: Partial<Record<Employee, string>> = {
  billing: "thread_billing",
  dispatch: "thread_dispatch",
  parts: "thread_parts",
};

const RULES: [Employee, RegExp][] = [
  [
    "tom",
    /\b(quote|quotation|devis|repair|r[ée]par|broken|broke|breakdown|panne|freezer|cong[ée]lateur|fridge|frigo|chambre froide|cold room|leak|fuite|not cooling|refroidit|died|en panne)/i,
  ],
  ["ask", /^\s*(why|how many|how much|do we|does|did|is it true|pourquoi|combien|est-ce que|avons-nous|a-t-on)\b/i],
  ["billing", /\b(invoic|factur|billing|bill\b|unpaid|impay|overdue|en retard|relance|reminder|payment|paiement|cash)/i],
  [
    "dispatch",
    /\b(schedul|planning|planif|technician|technicien|slot|cr[ée]neau|booking|book\b|r[ée]serv|rendez-vous|calendar|calendrier|dispatch|agenda)/i,
  ],
  ["parts", /\b(parts?\b|pi[èe]ces?\b|stock|blocked|bloqu|en attente|warehouse|entrep[oô]t|magasin|spare)/i],
];

/** The AI employee a typed request goes to. Nothing matched: Ask the company. */
export function routeRequest(text: string): Employee {
  for (const [who, rule] of RULES) if (rule.test(text)) return who;
  return "ask";
}

// ---- Words typed in this browser ----

type Msg = { _id: string; _creationTime: number; threadId: string; role: "user" | "assistant"; status: "final"; text: string; createdAt: number; finalAt: number; agentLabel?: string };

const local = new Map<string, Msg[]>();
const localThreads = new Map<string, { _id: string; title: string; createdAt: number; updatedAt: number }>();
let seq = 0;

export function liveMessage(threadId: string, id: string, role: "user" | "assistant", text: string, when: number, agentLabel?: string): Msg {
  return { _id: id, _creationTime: when, threadId, role, status: "final", text, createdAt: when, finalAt: when, ...(agentLabel ? { agentLabel } : {}) };
}

function say(threadId: string, role: "user" | "assistant", text: string, agentLabel?: string): void {
  const list = local.get(threadId) ?? [];
  seq += 1;
  list.push(liveMessage(threadId, `local_${threadId}_${seq}`, role, text, Date.now() + seq, agentLabel));
  local.set(threadId, list);
  const t = localThreads.get(threadId);
  if (t) t.updatedAt = Date.now();
}

export const localMessages = (threadId: string): Msg[] => local.get(threadId) ?? [];

/** The "Ask the company" and Tom side threads opened in this browser, newest first. */
export function localThreadDocs(): Any[] {
  return [...localThreads.values()]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .map((t) => ({ _id: t._id, _creationTime: t.createdAt, title: t.title, archived: false, pinned: false, updatedAt: t.updatedAt, lastReadAt: Date.now() }));
}

export const isLocalThread = (id: string) => localThreads.has(id);
export const localThreadDoc = (id: string) => localThreadDocs().find((t) => t._id === id) ?? null;

function openLocalThread(prefix: string, title: string): string {
  seq += 1;
  const id = `${prefix}_${Date.now().toString(36)}${seq}`;
  localThreads.set(id, { _id: id, title, createdAt: Date.now(), updatedAt: Date.now() });
  return id;
}

const short = (text: string) => (text.length > 48 ? `${text.slice(0, 47)}…` : text);

// ---- Answers ----

/** A wiki answer with its sources listed under it. */
async function askCompany(question: string, employee?: string): Promise<string> {
  const r = await postJson("/api/wiki/ask", { question, ...(employee ? { employee } : {}) });
  const cites: Any[] = r.citations ?? [];
  const seen = new Set<string>();
  const sources = cites
    .filter((c) => (seen.has(c.slug) ? false : (seen.add(c.slug), true)))
    .map((c) => {
      const files = (c.sources ?? []).map((s: Any) => `${s.file}${s.key ? ` (${s.key})` : ""}`).join("; ");
      return `${[...seen].indexOf(c.slug) + 1}. [${c.title}](${appLink(`/wiki/${c.slug}`)})${files ? `: ${files}` : ""}`;
    });
  // "[slug#fact]" markers become [n], the number of the source in the list.
  const order = [...seen];
  const answer = String(r.answer ?? "No answer.").replace(/\s?\[([a-z0-9-]+)#[^\]]*\]/g, (all, slug: string) => {
    const n = order.indexOf(slug);
    return n < 0 ? "" : ` [${n + 1}]`;
  });
  return sources.length ? `${answer}\n\n**Sources**\n\n${sources.join("\n")}` : answer;
}

/** Tom, as a typed turn. The case id when the words opened or continued a case. */
async function tomTurn(text: string): Promise<{ reply: string; case_id?: string }> {
  const form = new FormData();
  form.append("text", text);
  form.append("speak", "0");
  const res = await fetch("/api/speech/turn", { method: "POST", credentials: "include", body: form });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json?.ok === false) throw new Error(json?.error ?? `/api/speech/turn: ${res.status}`);
  return { reply: String(json.reply ?? ""), ...(json.case_id ? { case_id: String(json.case_id) } : {}) };
}

// ---- Sending ----

/** The home composer: the request goes to the AI employee the keywords name, and its thread opens. */
export async function startRouted(text: string, rememberCase: (id: string) => void): Promise<{ threadId: string }> {
  const who = routeRequest(text);
  if (who === "tom") {
    const turn = await tomTurn(text);
    if (turn.case_id) {
      rememberCase(turn.case_id);
      return { threadId: turn.case_id };
    }
    const id = openLocalThread("tom", `Tom: ${short(text)}`);
    say(id, "user", text);
    say(id, "assistant", turn.reply || "Tom needs a few more words about the repair.", "Tom");
    return { threadId: id };
  }
  const guide = GUIDE_THREAD[who];
  if (guide) {
    say(guide, "user", text);
    await answerIn(guide, who, text);
    return { threadId: guide };
  }
  const id = openLocalThread("ask", `Ask the company: ${short(text)}`);
  say(id, "user", text);
  await answerIn(id, "ask", text);
  return { threadId: id };
}

async function answerIn(threadId: string, who: Employee, text: string): Promise<void> {
  try {
    const reply = await askCompany(text, EMPLOYEE_ID[who]);
    say(threadId, "assistant", reply, EMPLOYEE_NAME[who]);
  } catch (e) {
    say(threadId, "assistant", `The company wiki did not answer (${(e as Error).message}). Try again in a moment.`, EMPLOYEE_NAME[who]);
  }
}

/** The thread composer. A case goes to Tom; an AI employee thread to that employee; any other live thread to Ask the company. */
export async function sendInThread(threadId: string, text: string, rememberCase: (id: string) => void): Promise<unknown> {
  if (threadId.startsWith("case_") || threadId.startsWith("tom_")) {
    say(threadId, "user", text);
    try {
      const turn = await tomTurn(text);
      say(threadId, "assistant", turn.reply || "Tom has no reply.", "Tom");
      if (turn.case_id && turn.case_id !== threadId) {
        rememberCase(turn.case_id);
        say(threadId, "assistant", `This opened a case: [open its thread](${appLink(`/job/${turn.case_id}`)}).`, "Tom");
      }
    } catch (e) {
      say(threadId, "assistant", `Tom did not answer: ${(e as Error).message}.`, "Tom");
    }
    return { ok: true };
  }
  const who = (Object.entries(GUIDE_THREAD).find(([, id]) => id === threadId)?.[0] as Employee | undefined) ?? "ask";
  say(threadId, "user", text);
  await answerIn(threadId, who, text);
  return { ok: true };
}

/** Whether the thread composer of this thread is wired to the API. */
export const isWiredThread = (id: string) =>
  id.startsWith("case_") || isLocalThread(id) || Object.values(GUIDE_THREAD).includes(id);

// ---- The AI employee threads' live data ----

const tableCell = (s: unknown) => String(s ?? "").replace(/\|/g, "/").replace(/\n/g, " ");

async function billingMessages(threadId: string): Promise<Msg[]> {
  const r = await getJson("/api/billing/candidates?limit=8");
  const items: Any[] = r.items ?? [];
  const rows = items.map(({ item, row }) => {
    const state = item.state ?? "pending";
    const act =
      state === "pending"
        ? `[Approve](${actionLink(`approve:${item.id}`)}) · [Reject](${actionLink(`reject:${item.id}`)})`
        : state;
    return `| ${tableCell(row?.visit_id ?? item.id)} | ${tableCell(row?.branch)} | ${tableCell(row?.visit_date)} | ${eur(item.amount_cents)} | ${act} |`;
  });
  const t = r.totals ?? {};
  const c = r.counts ?? {};
  const text = [
    `**Finished visits with no invoice** (export of ${r.snapshot_date})`,
    "",
    `${c.candidates ?? r.total} candidate visits, ${eur(t.candidate_cents)} excl. VAT estimated. ${c.overdue ?? "?"} invoices overdue, ${eur(t.overdue_ttc_cents)} incl. VAT.`,
    "",
    "| Visit | Branch | Date | Amount | Decision |",
    "| --- | --- | --- | --- | --- |",
    ...rows,
    "",
    "Approve records a sandbox invoice draft only: no invoice is issued and no email is sent. Estimates are candidate work for review, not collectible cash.",
  ].join("\n");
  return [liveMessage(threadId, "live_billing", "assistant", text, Date.now() - 1000, "Billing chaser")];
}

async function dispatchMessages(threadId: string): Promise<Msg[]> {
  const r = await getJson("/api/dispatch");
  const handoffs: Any[] = r.handoffs ?? [];
  const calendar: Any[] = r.calendar ?? [];
  const jobs = handoffs.length
    ? handoffs
        .map((h) => {
          const p = h.payload ?? {};
          const slot = calendar.find((c) => c.created_from_handoff === h.id);
          const where = slot ? `sandbox slot ${slot.date} ${slot.slot}, technician ${slot.technician_id}` : h.consumed_at ? "handled" : "waiting for a slot";
          return `- ${tableCell(p.quote_id ?? p.case_id ?? h.correlation_id)}: ${where}`;
        })
        .join("\n")
    : "No accepted job yet in this session. When a customer accepts a quote (in a Tom case thread), the job lands here with a sandbox calendar slot.";
  const d = r.double_bookings ?? {};
  const text = [
    "**Accepted jobs and sandbox calendar records**",
    "",
    jobs,
    "",
    `Planning export check: ${d.groups ?? 0} double bookings covering ${d.jobs ?? 0} planned jobs.`,
    "",
    "Calendar records are sandbox only: no technician is booked and no message is sent.",
  ].join("\n");
  return [liveMessage(threadId, "live_dispatch", "assistant", text, Date.now() - 1000, "Dispatch")];
}

async function partsMessages(threadId: string): Promise<Msg[]> {
  const [parts, staff] = await Promise.all([getJson("/api/parts"), getJson("/api/employees").catch(() => ({ employees: [] }))]);
  const me = (staff.employees ?? []).find((e: Any) => e.id === "emp_parts_01");
  const hired = Boolean(me?.hired_at) || me?.status === "active";
  const hire = hired
    ? `Hired${me?.hired_at ? ` on ${String(me.hired_at).slice(0, 10)}` : ""}. The hire and its handoff to Dispatch are in the team activity.`
    : `Not hired yet. [Hire the parts coordinator](${actionLink("hire:emp_parts_01")})`;
  const rows = (parts.matches ?? []).slice(0, 8).map(
    (m: Any) => `| ${tableCell(m.planif_id)} | ${tableCell(m.date)} | ${tableCell(m.agence)} | ${tableCell(m.part_label ?? m.part_ref)} | ${tableCell(m.label)} |`,
  );
  const text = [
    "**Jobs blocked waiting for a part**",
    "",
    hire,
    "",
    `${parts.awaiting_count} planned jobs (${parts.window?.from} to ${parts.window?.to}) wait for a part. For ${parts.in_branch_stock_count} of them the branch warehouse stock record lists the part; ${parts.no_stock_count} have no stock row.`,
    "",
    "| Job | Date | Branch | Part | Stock |",
    "| --- | --- | --- | --- | --- |",
    ...rows,
    "",
    String(parts.caveat ?? ""),
  ].join("\n");
  return [liveMessage(threadId, "live_parts", "assistant", text, Date.now() - 1000, "Parts coordinator")];
}

const GUIDE_DATA: Record<string, (id: string) => Promise<Msg[]>> = {
  thread_billing: billingMessages,
  thread_dispatch: dispatchMessages,
  thread_parts: partsMessages,
};

/** An AI employee thread or a local thread: its messages, newest first. Null for any other thread. */
export function guideMessages(threadId: string, intro: () => Msg[]): Promise<Msg[]> | null {
  const data = GUIDE_DATA[threadId];
  if (!data && !isLocalThread(threadId)) return null;
  return (async () => {
    const live = data ? await data(threadId).catch((e) => [liveMessage(threadId, "live_err", "assistant", `The API did not answer: ${(e as Error).message}.`, Date.now() - 1000)]) : [];
    // Typed words come after the live data.
    const typed = localMessages(threadId).map((m, i) => ({ ...m, createdAt: Date.now() + i, _creationTime: Date.now() + i }));
    return [...intro(), ...live, ...typed].sort((a, b) => b.createdAt - a.createdAt);
  })();
}

// ---- Action links ----

/** Runs one action link ("approve:<approval id>", "reject:<approval id>", "case-approve:<case id>", "case-reject:<case id>",
 * "case-accept:<case id>", "hire:<employee id>"). Answers a line that says what happened. */
export async function runAction(action: string): Promise<string> {
  const [verb, ...rest] = action.split(":");
  const id = encodeURIComponent(rest.join(":"));
  switch (verb) {
    case "approve":
      await postJson(`/api/approvals/${id}/approve`, {});
      return "Approved. A sandbox draft is recorded; nothing was sent.";
    case "reject":
      await postJson(`/api/approvals/${id}/reject`, { reason: "Rejected in thread" });
      return "Rejected.";
    case "case-approve":
      await postJson(`/api/cases/${id}/approve`, {});
      return "Quote approved.";
    case "case-reject":
      await postJson(`/api/cases/${id}/reject`, { reason: "Rejected in thread" });
      return "Quote rejected.";
    case "case-accept":
      await postJson(`/api/cases/${id}/accept`, {});
      return "Customer acceptance recorded. Dispatch got the job.";
    case "hire":
      await postJson("/api/hire", { employee_id: decodeURIComponent(id) });
      return "Parts coordinator hired. The hire and its handoff are in the team activity.";
    default:
      throw new Error(`unknown action ${verb}`);
  }
}

export type { Args };

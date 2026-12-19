// Dispatch's answers to any scheduling request, from the planned-jobs export, the technician roster, staff sites and
// past visits (skills = equipment types a technician has worked on). Moves are proposals only: nothing changes.
import type { Store, CalendarRecord, Handoff } from "../contract";
import type { Row } from "../parts/csv";
import { readRows } from "../parts/data";
import { FILES, siteKey } from "../parts/match";
import { loadTables } from "../parts/runtime";
import { buildCalendar, checkAvailability, findDoubleBookings, techniciansAtSite } from "./availability";
import { DISPATCH_ID, K, listHandoffs } from "./events";
import { readFilters, type NicheAnswer } from "../speech/niche";

const SITE_OF = { paris: "Gennevilliers", lyon: "Vénissieux" } as const;
const DAY_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DAY_FR = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const isMorning = (slot: string) => Number(slot.slice(0, 2)) < 12;
const weekday = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay();

const SRC_PLAN = { file: FILES.planned, key: "date_prevue, creneau_prevu, technicien, statut" };
const SRC_ROSTER = { file: FILES.roster, key: "date, matricule, statut" };
const SRC_STAFF = { file: FILES.staff, key: "poste, site" };

let skills: Map<string, Map<string, number>> | null = null;
/** Equipment type -> technician -> past visits on that type (Paris via the equipment register, Lyon via the job text). */
function skillMap(): Map<string, Map<string, number>> {
  if (skills) return skills;
  const parc = new Map(readRows("parc/parc_equipements.csv").map((r) => [r.equipement_id, r.type]));
  const m = new Map<string, Map<string, number>>();
  const add = (type: string | undefined, tech: string | undefined) => {
    if (!type || !tech) return;
    const t = m.get(type) ?? new Map<string, number>();
    t.set(tech, (t.get(tech) ?? 0) + 1);
    m.set(type, t);
  };
  for (const r of readRows("interventions/interventions_idf.csv")) add(parc.get(r.equipement_id), r.technicien);
  const byInitials = new Map(readRows(FILES.staff).map((r) => [r.initiales, r.matricule]));
  const LYON_TEXT: [RegExp, string][] = [
    [/gla[çc]on/i, "Machine à glaçons"], [/lave.?vaisselle/i, "Lave-vaisselle à capot"], [/chambre froide n[ée]g|cong[ée]l/i, "Chambre froide négative"],
    [/chambre froide/i, "Chambre froide positive"], [/four/i, "Four mixte"], [/hotte/i, "Hotte d'extraction"], [/vitrine/i, "Vitrine réfrigérée"],
    [/armoire|frigo/i, "Armoire réfrigérée"], [/cellule/i, "Cellule de refroidissement"], [/saladette/i, "Saladette / table réfrigérée"],
  ];
  for (const r of readRows("interventions/interventions_lyon.csv")) {
    const text = `${r["Matériel"] ?? ""} ${r["Panne signalée"] ?? ""}`;
    add(LYON_TEXT.find(([re]) => re.test(text))?.[1], byInitials.get(r.Tech));
  }
  skills = m;
  return m;
}

export async function dispatchAnswer(question: string, fr: boolean, s: Store, sid: string | null): Promise<NicheAnswer> {
  const f = readFilters(question);
  const t = loadTables();
  const cal = buildCalendar(t.planned, t.roster);
  const q = question;
  const siteOf = new Map(t.staff.map((r) => [r.matricule, r.site]));
  const inBranch = (tech: string) => !f.branch || siteKey(siteOf.get(tech) ?? "") === siteKey(SITE_OF[f.branch]);

  // Double bookings.
  if (/double.?book|doubl\w* r[ée]serv|clash|conflit|overlap/i.test(q)) {
    const d = findDoubleBookings(cal).filter((x) => inBranch(x.technician_id));
    const jobs = d.reduce((n, x) => n + x.planif_ids.length, 0);
    const rows = d.slice(0, f.top ?? 8).map((x) => `| ${x.date} | ${x.slot} | Technician ${x.technician_id} | ${x.planif_ids.join(", ")} |`);
    return {
      text: [
        fr ? `**${d.length} doubles réservations · ${jobs} interventions**` : `**${d.length} double bookings · ${jobs} jobs**`,
        "",
        "| Date | Slot | Technician | Jobs |",
        "| --- | --- | --- | --- |",
        ...rows,
        "",
        fr ? "Même technicien, même jour, même créneau. Je peux proposer un nouveau créneau pour chacune." : "Same technician, same day, same slot. Ask me to move one and I propose a free slot.",
      ].join("\n"),
      sources: [SRC_PLAN],
    };
  }

  // Skills: who knows an equipment type.
  if (f.equipment && /\b(who|which|qui|quel)\b.*\b(knows?|conna[iî]t|skill|exp[ée]rien|worked|best|meilleur|good at|sp[ée]cialist)/i.test(q)) {
    const techs = [...(skillMap().get(f.equipment)?.entries() ?? [])].filter(([tech]) => inBranch(tech)).sort((a, b) => b[1] - a[1]);
    const total = techs.reduce((n, [, c]) => n + c, 0);
    const rows = techs.slice(0, f.top ?? 5).map(([tech, c]) => `| Technician ${tech} | ${siteOf.get(tech) ?? "?"} | ${c} |`);
    return {
      text: [
        fr ? `**${techs.length} techniciens ont déjà travaillé sur : ${f.equipment}** (${total} visites)` : `**${techs.length} technicians have worked on: ${f.equipment}** (${total} past visits)`,
        "",
        fr ? "| Technicien | Site | Visites |" : "| Technician | Site | Visits |",
        "| --- | --- | --- |",
        ...rows,
        "",
        fr ? "Compétence = visites passées sur ce type d'équipement (registre des équipements à Paris, texte du bon à Lyon)." : "Skill = past visits on this equipment type (equipment register for Paris, job text for Lyon).",
      ].join("\n"),
      sources: [{ file: "interventions/interventions_idf.csv", key: "technicien, equipement_id" }, { file: "parc/parc_equipements.csv", key: "type" }, { file: "interventions/interventions_lyon.csv", key: "Tech, Matériel" }],
    };
  }

  // Move a job: a proposal only.
  const planId = f.ids.find((x) => x.startsWith("PLAN-"));
  if (planId && /\b(move|d[ée]plac|reschedul|reporter|d[ée]caler|shift)/i.test(q)) {
    const job = t.planned.find((r) => r.planif_id === planId);
    if (!job) return { text: fr ? `Je ne trouve pas l'intervention ${planId} dans le planning.` : `I find no planned job ${planId}.`, sources: [SRC_PLAN] };
    const target = cal.dates.find((d) => f.weekday !== null && weekday(d) === f.weekday && d !== job.date_prevue);
    if (!target) return { text: fr ? `Le planning couvre ${cal.dates[0]} à ${cal.dates.at(-1)} ; ce jour n'y est pas.` : `The planning covers ${cal.dates[0]} to ${cal.dates.at(-1)}; that day is not in it.`, sources: [SRC_PLAN] };
    const same = checkAvailability(cal, job.technicien, target, job.creneau_prevu, { ignorePlanifId: planId });
    let alt: string | null = null;
    if (!same.available) {
      for (const slot of cal.slots) {
        if (checkAvailability(cal, job.technicien, target, slot).available) { alt = `${slot}, same technician`; break; }
      }
      if (!alt) {
        const other = techniciansAtSite(t.staff, job.agence, target).find((x) => checkAvailability(cal, x, target, job.creneau_prevu).available);
        if (other) alt = `${job.creneau_prevu}, Technician ${other}`;
      }
    }
    const dayName = fr ? DAY_FR[weekday(target)] : DAY_EN[weekday(target)];
    return {
      text: [
        fr ? `**Proposition : ${planId} vers ${dayName} ${target}**` : `**Proposal: move ${planId} to ${dayName} ${target}**`,
        "",
        `- ${fr ? "Aujourd'hui" : "Now"}: ${job.date_prevue} ${job.creneau_prevu}, Technician ${job.technicien}, ${job.client_nom}`,
        same.available
          ? `- ${fr ? "Proposé" : "Proposed"}: ${target} ${job.creneau_prevu}, ${fr ? "même technicien (libre au planning)" : "same technician (free on the roster, no clash)"}`
          : `- ${fr ? "Même créneau impossible" : "Same slot not possible"}: ${same.reason}${alt ? `\n- ${fr ? "Proposé" : "Proposed"}: ${target} ${alt}` : ""}`,
        "",
        fr ? "Ce n'est qu'une proposition. Rien ne change dans le planning tant qu'un responsable ne l'a pas validée." : "This is a proposal only. Nothing changes in the planning until a manager approves it.",
      ].join("\n"),
      sources: [SRC_PLAN, SRC_ROSTER],
    };
  }

  // Accepted jobs from Tom and their bookings.
  if (/\b(accepted|accept[ée]|book (the|it)|r[ée]serve[rz]? (le|la|l'))/i.test(q)) {
    const visible = (x: { session_id: string | null }) => x.session_id === null || x.session_id === sid;
    const handoffs = (await listHandoffs(s, DISPATCH_ID).catch(() => [] as Handoff[])).filter(visible).filter((h) => h.kind === "accepted_job");
    const cal2 = await s.range<CalendarRecord>(K.calendarList, 0, -1).catch(() => [] as CalendarRecord[]);
    const lines = handoffs.slice(0, 5).map((h, i) => {
      const c = cal2.find((x) => x.created_from_handoff === h.id);
      return `- ${fr ? "Travail" : "Job"} ${i + 1}: ${c ? `${fr ? "réservé le" : "booked for"} ${c.date}, ${c.slot}, Technician ${c.technician_id}` : fr ? "en attente d'un créneau" : "waiting for a slot"}`;
    });
    return {
      text: lines.length
        ? [fr ? `**${lines.length} travaux acceptés**` : `**${lines.length} accepted jobs**`, "", ...lines, "", fr ? "Je prends le premier technicien libre du site. Aucun message ne part au technicien." : "I take the first free technician at the site. No message goes to the technician."].join("\n")
        : fr
          ? "Aucun devis accepté pour l'instant. Quand un client accepte un devis de Tom, le travail arrive ici et je réserve le premier créneau libre."
          : "No accepted quote yet. When a customer accepts one of Tom's quotes, the job comes here and I book the first free slot.",
      sources: [SRC_PLAN, SRC_ROSTER],
    };
  }

  // Who is free: a day (and slot) in the planning window.
  const days = cal.dates.filter((d) => f.weekday === null || weekday(d) === f.weekday);
  if (/\b(free|available|libre|dispo|who can|qui peut|capacity|capacit)/i.test(q) || f.weekday !== null) {
    const day = days[0] ?? cal.dates[0];
    const slots = cal.slots.filter((x) => !f.slot || (f.slot === "morning" ? isMorning(x) : !isMorning(x)));
    const sites = f.branch ? [SITE_OF[f.branch]] : [SITE_OF.paris, SITE_OF.lyon];
    const out: string[] = [];
    let free = 0;
    let all = 0;
    for (const site of sites) {
      const techs = techniciansAtSite(t.staff, site, day);
      all += techs.length;
      const ok = techs.filter((x) => slots.every((slot) => checkAvailability(cal, x, day, slot).available));
      free += ok.length;
      out.push(`- ${site === "Vénissieux" ? "Lyon" : "Paris"}: ${ok.length} of ${techs.length} free${ok.length ? ` (${ok.slice(0, 8).map((x) => x).join(", ")}${ok.length > 8 ? ", …" : ""})` : ""}`);
    }
    const dayName = fr ? DAY_FR[weekday(day)] : DAY_EN[weekday(day)];
    const part = f.slot ? (fr ? (f.slot === "morning" ? " matin" : " après-midi") : ` ${f.slot}`) : "";
    return {
      text: [
        fr ? `**${free} techniciens libres ${dayName} ${day}${part}**` : `**${free} of ${all} technicians free on ${dayName} ${day}${part}**`,
        "",
        ...out,
        "",
        fr ? `Libre = au travail selon le planning RH et aucune intervention sur ${slots.join(", ")}.` : `Free = working on the roster and no planned job in ${slots.join(", ")}.`,
        f.weekday !== null && !days.length ? (fr ? `Ce jour n'est pas dans le planning (${cal.dates[0]} à ${cal.dates.at(-1)}) : premier jour montré.` : `That day is not in the planning (${cal.dates[0]} to ${cal.dates.at(-1)}), so I show the first day.`) : "",
      ].join("\n").replace(/\n{3,}/g, "\n\n").trim(),
      sources: [SRC_PLAN, SRC_ROSTER, SRC_STAFF],
    };
  }

  // Default: the planning at a glance.
  const rows = t.planned.filter((r) => !f.branch || siteKey(r.agence) === siteKey(SITE_OF[f.branch]));
  const by = (st: string) => rows.filter((r) => r.statut === st).length;
  const d = findDoubleBookings(cal);
  return {
    text: [
      fr ? `**${rows.length} interventions planifiées du ${cal.dates[0]} au ${cal.dates.at(-1)}**` : `**${rows.length} planned jobs from ${cal.dates[0]} to ${cal.dates.at(-1)}**`,
      "",
      `- ${fr ? "Planifiées" : "Scheduled"}: ${by("planifiee")}`,
      `- ${fr ? "En cours" : "In progress"}: ${by("en_cours")}`,
      `- ${fr ? "En attente de pièce" : "Waiting for a part"}: ${by("en_attente_piece")}`,
      `- ${fr ? "Doubles réservations" : "Double bookings"}: ${d.length}`,
      "",
      fr ? "Demandez-moi qui est libre un jour donné, qui connaît un équipement, ou de déplacer une intervention." : "Ask me who is free on a day, who knows a machine type, or to move a job.",
    ].join("\n"),
    sources: [SRC_PLAN],
  };
}

export type { Row };

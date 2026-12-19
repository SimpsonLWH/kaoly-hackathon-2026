import type { SourceRef } from "../contract";
import { loadIndex } from "../data";
import type { WikiPage } from "./types";

// Live facts for a department page, read from the data index: who is in the team, the visits its technicians did in
// the last 30 days of the export, and the visits planned for them. Each fact cites the file it was counted from.

const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "");

const TYPE_WORD: Record<string, string> = {
  depannage: "breakdowns",
  dep: "breakdowns",
  maintenance: "maintenance visits",
  entretien: "maintenance visits",
  mnt: "maintenance visits",
  revisite: "return visits",
  retour: "return visits",
  installation: "installations",
  preventive: "preventive maintenance visits",
  ins: "installations",
  controle_etancheite: "leak checks",
  ctrl: "leak checks",
};
const typeWord = (t: string) => TYPE_WORD[fold(t).replace(/[^a-z_]/g, "")] ?? TYPE_WORD[t.toLowerCase()] ?? t.toLowerCase().replace(/_/g, " ");
const SITE_FILE: SourceRef = { file: "rh/salaries.csv", key: "service" };

/** The department's live facts as a page, or null when the page is not a department or nothing matches. */
export function departmentLive(page: WikiPage | null): WikiPage | null {
  if (!page || page.type !== "department") return null;
  const key = fold(page.slug.replace(/^dept-/, ""));
  let staff;
  try {
    staff = loadIndex("staff").filter((s) => !s.end && fold(s.service) === key);
  } catch {
    return null;
  }
  if (!staff.length) return null;
  const id = `live-${page.slug}`;
  const facts: WikiPage["facts"] = [];
  const add = (text: string, sources: SourceRef[]) => facts.push({ id: `${id}#${facts.length + 1}`, text, sources });
  const service = staff[0]!.service;
  const bySite = count(staff.map((s) => s.site));
  const roles = count(staff.map((s) => s.role)).slice(0, 3);
  add(
    `${staff.length} active staff in ${service}: ${bySite.map(([k, n]) => `${k} ${n}`).join(", ")}. Main roles: ${roles.map(([k, n]) => `${k} (${n})`).join(", ")}.`,
    [{ ...SITE_FILE, key: `service:${service}` }],
  );
  const who = new Set(staff.flatMap((s) => [s.id, s.initials].filter(Boolean)));
  try {
    const visits = loadIndex("interventions").filter((v) => who.has(v.tech) && v.date);
    if (visits.length) {
      const last = visits.reduce((m, v) => ((v.date ?? "") > m ? (v.date ?? "") : m), "");
      const from = new Date(Date.parse(last.slice(0, 10)) - 30 * 864e5).toISOString().slice(0, 10);
      const recent = visits.filter((v) => (v.date ?? "") >= from);
      const types = count(recent.map((v) => typeWord(v.type))).slice(0, 4);
      const files = [...new Set(recent.map((v) => v.src.file))].map((file) => ({ file, key: `tech in ${service}, ${from} to ${last.slice(0, 10)}` }));
      add(
        `In the 30 days to ${last.slice(0, 10)}, the team's technicians did ${recent.length} visits: ${types.map(([k, n]) => `${n} ${k}`).join(", ")}.`,
        files,
      );
      const people = new Set(recent.map((v) => v.tech)).size;
      if (people) add(`${people} people in ${service} went out on visits in those 30 days.`, files);
    }
    const planned = loadIndex("interventions_planned").filter((v) => who.has(v.tech));
    if (planned.length) {
      add(
        `${planned.length} visits are planned for the team in the week from ${planned.map((v) => v.date).sort()[0]}.`,
        [{ file: "interventions/interventions_planifiees.csv", key: `tech in ${service}` }],
      );
    }
  } catch {
    // The visits index is optional: the staff fact still stands.
  }
  return {
    slug: id,
    type: "department",
    title: `${page.title}: staff and visits`,
    summary: `Live figures for ${page.title}, counted from the staff and visit records.`,
    facts,
    related: [],
    tags: [],
    employees: page.employees,
  } as WikiPage;
}

function count(xs: string[]): [string, number][] {
  const m = new Map<string, number>();
  for (const x of xs) m.set(x, (m.get(x) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}

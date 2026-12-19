// Build step: npx tsx lib/voice/build-staff.ts
// Reads <repo>/data/messagerie and rh/salaries.csv, writes lib/voice/staff-voices.json.
// Per staff member: counts, deterministic stats, and up to 20 scrubbed samples (server-only; never returned by the API).
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseCsv } from "../data/parse";
import { analyse, notesFromStats, scrub, type StyleStats } from "./style";

export interface StaffVoice {
  id: string; name: string; role: string; branch: string;
  email_count: number; teams_count: number;
  stats: StyleStats; notes: string;
  sample_refs: string[]; samples: string[];
}

const RAW = path.join(__dirname, "..", "..", "..", "data");
const jsonl = (p: string) => readFileSync(path.join(RAW, p), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

const staff = parseCsv(readFileSync(path.join(RAW, "rh/salaries.csv"), "utf8"), ",");
const emails = jsonl("messagerie/courriels.jsonl") as { id: string; de: string; corps: string }[];
const teams = jsonl("messagerie/teams.jsonl") as { id: string; auteur: string; texte: string }[];

const byName = new Map(staff.map((s) => [norm(`${s.prenom} ${s.nom}`), s.matricule]));
const mail = new Map<string, { id: string; text: string }[]>(), chat = new Map<string, { id: string; text: string }[]>();
const emailOf = new Map(staff.map((s) => [String(s.email).toLowerCase(), s.matricule]));
const add = (m: typeof mail, k: string, v: { id: string; text: string }) => (m.get(k) ?? m.set(k, []).get(k)!).push(v);

for (const e of emails) {
  if (!/brevane/i.test(e.de)) continue;
  let who = emailOf.get(e.de.toLowerCase());
  if (!who) {
    // Shared mailbox: the author signs in the last lines ("Hélène Mercier - SAV Brévane").
    const tail = norm(e.corps.trim().split("\n").slice(-3).join(" "));
    for (const [n, id] of byName) if (tail.includes(n)) { who = id; break; }
  }
  if (who) add(mail, who, { id: e.id, text: e.corps });
}
for (const t of teams) add(chat, t.auteur, { id: t.id, text: t.texte });

const out: StaffVoice[] = [];
for (const s of staff) {
  const m = mail.get(s.matricule) ?? [], c = chat.get(s.matricule) ?? [];
  if (m.length + c.length === 0) continue;
  const all = [...m, ...c].map((x) => ({ ...x, text: scrub(x.text) }));
  const stats = analyse(all.map((x) => x.text));
  // Prefer longer, distinct messages as samples: emails first, then chat.
  const seen = new Set<string>();
  const pick = [...m.map((x) => ({ ...x, text: scrub(x.text) })).sort((a, b) => b.text.length - a.text.length), ...c.map((x) => ({ ...x, text: scrub(x.text) }))]
    .filter((x) => { const k = x.text.trim().slice(0, 60); if (seen.has(k) || x.text.trim().length < 15) return false; seen.add(k); return true; })
    .slice(0, 20);
  out.push({
    id: s.matricule, name: `${s.prenom} ${s.nom}`, role: s.poste, branch: s.site,
    email_count: m.length, teams_count: c.length, stats, notes: notesFromStats(stats),
    sample_refs: pick.map((x) => x.id), samples: pick.map((x) => x.text.trim().slice(0, 400)),
  });
}
out.sort((a, b) => b.email_count + b.teams_count - (a.email_count + a.teams_count));
writeFileSync(path.join(__dirname, "staff-voices.json"), JSON.stringify(out));
console.log(`staff voices: ${out.length}; top: ${out.slice(0, 5).map((x) => `${x.name} ${x.email_count}/${x.teams_count}`).join(", ")}`);

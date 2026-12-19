// Technician availability and double-booking checks on the planned export + roster.
import type { SourceRef } from "../contract";
import type { Row } from "../parts/csv";
import { FILES, siteKey } from "../parts/match";

export interface Calendar {
  roster: Map<string, Row>; // `${date}|${matricule}` -> roster row
  bookings: Map<string, string[]>; // `${tech}|${date}|${slot}` -> planif_ids
  slots: string[]; // distinct slots seen in the planned export, in time order
  dates: string[]; // distinct planned dates, sorted
  rosterRange: { from: string; to: string } | null;
}

export function buildCalendar(planned: Row[], roster: Row[]): Calendar {
  const r = new Map<string, Row>();
  let from = "";
  let to = "";
  for (const row of roster) {
    r.set(`${row.date}|${row.matricule}`, row);
    if (!from || row.date < from) from = row.date;
    if (!to || row.date > to) to = row.date;
  }
  const bookings = new Map<string, string[]>();
  for (const p of planned) {
    if (!p.technicien) continue;
    const k = `${p.technicien}|${p.date_prevue}|${p.creneau_prevu}`;
    bookings.set(k, [...(bookings.get(k) ?? []), p.planif_id]);
  }
  const slots = [...new Set(planned.map((p) => p.creneau_prevu).filter(Boolean))].sort();
  const dates = [...new Set(planned.map((p) => p.date_prevue).filter(Boolean))].sort();
  return { roster: r, bookings, slots, dates, rosterRange: from ? { from, to } : null };
}

export interface DoubleBooking {
  technician_id: string;
  date: string;
  slot: string;
  planif_ids: string[];
  sources: SourceRef[];
}

/** Same technician, same date, same slot, more than one planned job. */
export function findDoubleBookings(cal: Calendar): DoubleBooking[] {
  const out: DoubleBooking[] = [];
  for (const [k, ids] of cal.bookings) {
    if (ids.length < 2) continue;
    const [technician_id, date, slot] = k.split("|");
    out.push({ technician_id, date, slot, planif_ids: ids, sources: ids.map((id) => ({ file: FILES.planned, key: id })) });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.slot.localeCompare(b.slot) || a.technician_id.localeCompare(b.technician_id));
}

export interface AvailabilityCheck {
  technician_id: string;
  date: string;
  slot: string;
  roster_status: string | null; // travail | conge | maladie | formation | null = no roster row
  conflicts: string[]; // other planned jobs in the same slot
  available: boolean;
  reason: string;
  sources: SourceRef[];
}

export function checkAvailability(
  cal: Calendar,
  technician_id: string,
  date: string,
  slot: string,
  opts: { ignorePlanifId?: string; sandboxTaken?: Set<string> } = {},
): AvailabilityCheck {
  const rosterRow = cal.roster.get(`${date}|${technician_id}`);
  const roster_status = rosterRow?.statut ?? null;
  const key = `${technician_id}|${date}|${slot}`;
  const conflicts = (cal.bookings.get(key) ?? []).filter((id) => id !== opts.ignorePlanifId);
  const sources: SourceRef[] = conflicts.map((id) => ({ file: FILES.planned, key: id, note: "same technician, date and slot" }));
  if (rosterRow) sources.push({ file: FILES.roster, key: `${date}|${technician_id}`, note: `statut=${roster_status}` });
  let reason = "On roster (travail) and no other planned job in this slot.";
  let available = true;
  if (!rosterRow) {
    available = false;
    reason = `No roster row for ${technician_id} on ${date}.`;
  } else if (roster_status !== "travail") {
    available = false;
    reason = `Roster status on ${date} is ${roster_status}.`;
  } else if (conflicts.length) {
    available = false;
    reason = `Double booking: ${conflicts.join(", ")} in the same slot.`;
  } else if (opts.sandboxTaken?.has(key)) {
    available = false;
    reason = "Slot already holds a sandbox booking.";
  }
  return { technician_id, date, slot, roster_status, conflicts, available, reason, sources };
}

/** Technicians at a site, from staff rows (matricule, poste, site, date_sortie only). */
export function techniciansAtSite(staff: Row[], agence: string, onDate: string): string[] {
  const site = siteKey(agence);
  return staff
    .filter((s) => /^technicien/i.test(s.poste ?? "") && siteKey(s.site ?? "") === site)
    .filter((s) => !s.date_sortie || s.date_sortie > onDate)
    .map((s) => s.matricule)
    .sort();
}

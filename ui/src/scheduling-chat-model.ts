import { timesIn } from "./notifications-chat-model";
import { type PageReply, seen } from "./page-talk";
import { type Prefs, phoneOk, type StartStyle } from "./scheduling-model";

// What your AI employee says about the Scheduling page, and what it answers when you talk to it. A change is a proposal until you say yes.
// It names the row it shows in so the page can open it, scroll to it and light it; it is merged into your settings as they are when
// you say yes, never as they were when you asked.

export interface SchedulingChange {
  /** The row it lands on (`data-row` on the page). */
  row: string;
  patch: Partial<Prefs>;
  /** What the keys in `patch` held when the change was proposed: if they have changed since, it is asked again, not overwritten. */
  from?: Partial<Prefs>;
}

const reply = (text: string, changes?: SchedulingChange[]): PageReply<SchedulingChange> =>
  changes && changes.length > 0 ? { text, proposal: { changes } } : { text };

const DAY_WORDS: [number, RegExp][] = [
  [1, /\bmon(?:day)?s?\b/i],
  [2, /\btue(?:s|sday)?s?\b/i],
  [3, /\bwed(?:nesday)?s?\b/i],
  [4, /\bthu(?:r|rs|rsday)?s?\b/i],
  [5, /\bfri(?:day)?s?\b/i],
  [6, /\bsat(?:urday)?s?\b/i],
  [7, /\bsun(?:day)?s?\b/i],
];
export const DAY_FULL = ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** The days a sentence names: "Monday to Thursday", "weekdays", "Mon, Wed and Fri", "every day". */
export function daysIn(t: string): number[] {
  if (/\b(?:every ?day|daily|all week|seven days)\b/i.test(t)) return [1, 2, 3, 4, 5, 6, 7];
  if (/\bweekdays?\b/i.test(t)) return [1, 2, 3, 4, 5];
  if (/\bweekends?\b/i.test(t)) return [6, 7];
  const hits = DAY_WORDS.flatMap(([d, re]) => {
    const m = re.exec(t);
    return m ? [{ d, at: m.index, end: m.index + m[0].length }] : [];
  }).sort((x, y) => x.at - y.at);
  const [h0, h1] = hits;
  // "Monday to Thursday", "Mon-Fri": a range from the first day to the second, then any days named after it.
  if (h0 && h1 && /^\s*(?:-|–|to|through|thru|until)\s*$/i.test(t.slice(h0.end, h1.at))) {
    const range = h0.d <= h1.d ? Array.from({ length: h1.d - h0.d + 1 }, (_, i) => h0.d + i) : [h0.d, h1.d];
    return [...new Set([...range, ...hits.slice(2).map((h) => h.d)])].sort((x, y) => x - y);
  }
  return hits.map((h) => h.d);
}

const daysWords = (days: readonly number[]): string => {
  const d = [...days].sort((a, b) => a - b);
  if (d.length === 7) return "every day";
  if (d.join() === "1,2,3,4,5") return "weekdays";
  if (d.length > 2 && d.every((x, i) => i === 0 || x === (d[i - 1] ?? 0) + 1))
    return `${DAY_FULL[d[0] ?? 1]} to ${DAY_FULL[d[d.length - 1] ?? 1]}`;
  return d.map((x) => DAY_FULL[x]).join(", ");
};

/** What is set right now, in your AI employee's voice. */
export function schedulingSummary(p: Prefs): string {
  const days = [...new Set(p.workingHours.map((h) => h.day))];
  if (days.length === 0) return "I haven't got your work hours yet. Tell me when you work.";
  const first = p.workingHours[0];
  const same = p.workingHours.every((h) => h.start === first?.start && h.end === first?.end);
  const hours = same && first ? `${first.start} to ${first.end}` : "different hours on different days";
  const rule = p.hardLimit ? "I never book outside them." : "Everything else is personal time.";
  return `You work ${daysWords(days)}, ${hours}. ${rule}`;
}

const NUM_WORDS: Record<string, number> = {
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  twelve: 12,
  fifteen: 15,
  twenty: 20,
  thirty: 30,
  forty: 40,
  sixty: 60,
};
/** The first number in a sentence, in words or digits ("half an hour" is 30 minutes). */
function numberIn(t: string): number | null {
  if (/\bhalf an? hour\b/i.test(t)) return 0.5;
  const m =
    /\b(\d+(?:\.\d+)?)\b|\b(one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty|thirty|forty|sixty)\b/i.exec(
      t,
    );
  if (!m) return null;
  return m[1] !== undefined ? Number(m[1]) : (NUM_WORDS[(m[2] ?? "").toLowerCase()] ?? null);
}
/** A length of time in minutes: "15 minutes", "an hour", "half an hour", "2 hours". */
function minutesIn(t: string): number | null {
  if (/\bhalf an? hour\b/i.test(t)) return 30;
  const m =
    /\b(\d+(?:\.\d+)?|a|an|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty|thirty|forty|sixty)\s*(minutes?|mins?|hours?|hrs?|days?|weeks?)\b/i.exec(
      t,
    );
  if (!m) return null;
  const n = /^\d/.test(m[1] ?? "") ? Number(m[1]) : (NUM_WORDS[(m[1] ?? "").toLowerCase()] ?? NaN);
  if (Number.isNaN(n)) return null;
  const unit = (m[2] ?? "").toLowerCase();
  return unit.startsWith("h") ? n * 60 : unit.startsWith("d") ? n * 1440 : unit.startsWith("w") ? n * 10080 : n;
}

/** The reply, with each change remembering the values it was proposed against. */
export function schedulingReply(said: string, p: Prefs): PageReply<SchedulingChange> {
  const r = schedulingReplyRaw(said, p);
  if (!r.proposal) return r;
  return { ...r, proposal: { changes: r.proposal.changes.map((c) => ({ ...c, from: seen(c.patch, p) })) } };
}

function schedulingReplyRaw(said: string, p: Prefs): PageReply<SchedulingChange> {
  const t = said.trim();
  const off = /\b(?:stop|no more|don't|do not|turn off|without|never|no)\b/i.test(t);
  if (/\?\s*$/.test(t) && /^(?:why|what|how|when|where|which|do i|does|is|are)\b/i.test(t)) {
    return reply(
      "I only offer times when you're free, inside your work hours, with the gaps and limits you've set. Tell me what to change.",
    );
  }

  // Work hours: the days, the start and the end.
  const timesAll = timesIn(t);
  const worksWord =
    /\b(?:i work|work(?:ing)?|my (?:work )?hours|hours? (?:are|is)|start|finish|end|open|close|off)\b/i.test(t);
  const hoursWord = /\bwork|\bhours\b|\bstart\b|\bfinish\b|\bend\b|\boff\b|\bday off\b/i.test(t);
  if (
    hoursWord &&
    !/\b(?:meetings?|breaks?|notice|calls?|link|copy|lunch|focus|offer)\b/i.test(t.replace(/work hours/gi, ""))
  ) {
    const days = daysIn(t);
    const current = p.workingHours;
    if (/\b(?:off|not work|don't work|no work|skip)\b/i.test(t) && days.length > 0) {
      const next = current.filter((h) => !days.includes(h.day));
      if (next.length === current.length) return reply("You're not working those days already.");
      if (next.length === 0) return reply("That would leave you no work days, so I'd leave it.");
      return reply(`I'd take ${daysWords(days)} off your work week.`, [
        { row: "hours", patch: { workingHours: next } },
      ]);
    }
    const [a, rawEnd] = timesAll;
    // "9 to 5" means 5 in the afternoon.
    const b =
      rawEnd && a && rawEnd <= a && !/\b(?:am|pm)\b/i.test(t)
        ? `${String(Number(rawEnd.slice(0, 2)) + 12).padStart(2, "0")}${rawEnd.slice(2)}`
        : rawEnd;
    if (a && b && worksWord) {
      const set = days.length > 0 ? days : [...new Set(current.map((h) => h.day))];
      // A range or "weekdays" is the whole week; one or two named days only change those days, unless you say "only".
      const wholeWeek = days.length === 0 || days.length >= 3 || /\b(?:only|just|instead)\b/i.test(t);
      const base = wholeWeek ? [] : current.filter((h) => !days.includes(h.day));
      const next = [...base, ...set.map((day) => ({ day, start: a, end: b }))].sort((x, y) => x.day - y.day);
      return reply(`I'd set your work hours to ${a} to ${b}, ${daysWords([...new Set(next.map((h) => h.day))])}.`, [
        { row: "hours", patch: { workingHours: next } },
      ]);
    }
    if (a && /\b(?:start|begin|open|from)\b/i.test(t) && !/\b(?:finish|end|until|close)\b/i.test(t)) {
      return reply(`I'd start your work days at ${a}.`, [
        {
          row: "hours",
          patch: {
            workingHours: current.map((h) => (days.length === 0 || days.includes(h.day) ? { ...h, start: a } : h)),
          },
        },
      ]);
    }
    if (a && /\b(?:finish|end|until|close|stop work)\b/i.test(t)) {
      // "finish at 5" means 5 in the afternoon.
      const endAt =
        !/\b(?:am|pm)\b/i.test(t) && a < "12:00" && current.every((h) => a <= h.start)
          ? `${String(Number(a.slice(0, 2)) + 12).padStart(2, "0")}${a.slice(2)}`
          : a;
      return reply(`I'd end your work days at ${endAt}.`, [
        {
          row: "hours",
          patch: {
            workingHours: current.map((h) => (days.length === 0 || days.includes(h.day) ? { ...h, end: endAt } : h)),
          },
        },
      ]);
    }
  }

  if (
    /\b(?:outside|beyond)\b.*\b(?:work(?:ing)? hours|hours)\b|\bonly\b.*\b(?:work(?:ing)? hours|during work)\b/i.test(t)
  ) {
    const hard =
      !/\b(?:allow|ok|okay|sometimes|may)\b|(?<!['’])\bcan\b(?!['’])/i.test(t) &&
      (off || /\b(?:can['’]?t|cannot|shouldn['’]?t|must not)\b/i.test(t) || /\bonly\b/i.test(t));
    return p.hardLimit === hard
      ? reply("That's already how it is.")
      : reply(
          hard
            ? "I'd never book outside your work hours."
            : "I'd allow meetings outside your work hours when it makes sense.",
          [{ row: "hard-limit", patch: { hardLimit: hard } }],
        );
  }

  // Gaps and limits.
  if (/\bbreaks?\b/i.test(t) && !/\blunch\b/i.test(t)) {
    const m = minutesIn(t) ?? (off ? 0 : null);
    if (m === null) return reply('How long a break? For example "a 10 minute break after meetings".');
    return p.breakMinutes === m
      ? reply("That's already how it is.")
      : reply(`I'd leave a ${m === 0 ? "no" : `${m} minute`} break after meetings.`, [
          { row: "break", patch: { breakMinutes: m } },
        ]);
  }
  if (/\b(?:between|gap between)\b.*\bmeetings?\b|\bbuffer\b/i.test(t)) {
    const m = minutesIn(t) ?? (off ? 0 : null);
    if (m === null) return reply('How much time? For example "15 minutes between meetings".');
    return p.bufferMinutes === m
      ? reply("That's already how it is.")
      : reply(m === 0 ? "I'd stop leaving time between meetings." : `I'd leave ${m} minutes between meetings.`, [
          { row: "buffer", patch: { bufferMinutes: m } },
        ]);
  }
  if (/\bin a row\b|\bback[- ]to[- ]back\b/i.test(t)) {
    if (/\bno back[- ]to[- ]back\b|\bnever back[- ]to[- ]back\b/i.test(t)) {
      return reply("I'd never put meetings back to back.", [{ row: "max-row", patch: { maxBackToBack: 1 } }]);
    }
    if (/\bno limit\b|\bunlimited\b/i.test(t) || (off && numberIn(t) === null)) {
      return p.maxBackToBack === undefined
        ? reply("There's no limit already.")
        : reply("I'd take off the limit on meetings in a row.", [
            { row: "max-row", patch: { maxBackToBack: undefined } },
          ]);
    }
    const n = numberIn(t);
    if (n === null) return reply('How many? For example "no more than 3 meetings in a row".');
    return reply(`I'd allow at most ${n} meetings in a row.`, [
      { row: "max-row", patch: { maxBackToBack: Math.round(n) } },
    ]);
  }
  if (
    /\bmeetings?\b.*\b(?:a day|per day|each day|daily)\b|\b(?:a day|per day)\b.*\bmeetings?\b/i.test(t) &&
    /\b(?:hours?|hrs?)\b/i.test(t)
  ) {
    if (/\bno limit\b|\bunlimited\b/i.test(t))
      return p.maxMeetingHours === undefined
        ? reply("There's no limit already.")
        : reply("I'd take off the daily meeting limit.", [{ row: "max-hours", patch: { maxMeetingHours: undefined } }]);
    const m = minutesIn(t.replace(/\b(?:a|per|each) day\b/gi, ""));
    if (m === null) return reply('How many hours? For example "at most 4 hours of meetings a day".');
    return reply(`I'd limit meetings to ${m / 60} hours a day.`, [
      { row: "max-hours", patch: { maxMeetingHours: m / 60 } },
    ]);
  }

  // Proposals.
  if (/\bnotice\b/i.test(t)) {
    const m = minutesIn(t);
    if (m === null) return reply('How much notice? For example "at least a day of notice".');
    const hours = Math.round(m / 60);
    return p.minNoticeHours === hours
      ? reply("That's already how it is.")
      : reply(`I'd offer nothing sooner than ${hours} hours from now.`, [
          { row: "notice", patch: { minNoticeHours: hours } },
        ]);
  }
  if (
    /\b(?:look|offer|propose)\b.*\b(?:ahead|within|over|next)\b|\bahead\b/i.test(t) &&
    /\b(?:days?|weeks?)\b/i.test(t)
  ) {
    const m = minutesIn(t);
    if (m === null) return reply('How far ahead? For example "look two weeks ahead".');
    const days = Math.min(30, Math.max(1, Math.round(m / 1440)));
    return reply(`I'd offer times up to ${days} days ahead.`, [{ row: "ahead", patch: { proposalDays: days } }]);
  }
  const style: StartStyle | null = /\bon the hour\b/i.test(t)
    ? "on_the_hour"
    : /\b(?:half past|half hour|:30)\b/i.test(t)
      ? "half_hour"
      : /\bany ?time\b/i.test(t) && /\bstart\b/i.test(t)
        ? "any"
        : null;
  if (style && /\b(?:start|begin|times?)\b/i.test(t)) {
    return (p.startStyle ?? "any") === style
      ? reply("That's already how it is.")
      : reply("I'd change when offered times may begin.", [{ row: "start-style", patch: { startStyle: style } }]);
  }
  if (/\b(?:offer|propose|suggest|give)\b.*\b(?:times?|options?|slots?)\b/i.test(t)) {
    const n = numberIn(t);
    if (n === null) return reply('How many? For example "offer 3 times".');
    const count = Math.min(10, Math.max(1, Math.round(n)));
    return p.proposalCount === count
      ? reply("That's already how it is.")
      : reply(`I'd offer ${count} times at once.`, [{ row: "count", patch: { proposalCount: count } }]);
  }
  if (/\b(?:gap|apart)\b/i.test(t) && /\b(?:options?|times?)\b/i.test(t)) {
    const m = minutesIn(t) ?? (off ? 0 : null);
    if (m === null) return reply('How far apart? For example "options at least 30 minutes apart".');
    return (p.optionGapMinutes ?? 0) === m
      ? reply("That's already how it is.")
      : reply(`I'd keep offered times ${m} minutes apart.`, [{ row: "gap", patch: { optionGapMinutes: m } }]);
  }
  if (/\b(?:group|bunch|cluster|spread)\b/i.test(t) && /\bmeetings?\b/i.test(t)) {
    const shaping = /\bspread\b/i.test(t) ? "spread" : "consolidate";
    return p.dayShaping === shaping
      ? reply("That's already how it is.")
      : reply(
          shaping === "spread"
            ? "I'd spread your meetings across the week."
            : "I'd group your meetings on the same days.",
          [{ row: "shaping", patch: { dayShaping: shaping } }],
        );
  }
  if (/\bcop(?:y|ied|ying)\b/i.test(t) && /\b(?:you|pemble)\b/i.test(t)) {
    const want = !off;
    return (p.copyAssistant ?? false) === want
      ? reply("That's already how it is.")
      : reply(
          want ? "I'd be copied on the scheduling emails I write." : "I'd stop copying myself on scheduling emails.",
          [{ row: "copy", patch: { copyAssistant: want } }],
        );
  }
  if (/\b(?:video|zoom|meet link|meeting link|phone call|phone|no link|dial)\b/i.test(t)) {
    const number = /(\+?[\d][\d\s().-]{6,})/.exec(t)?.[1]?.trim();
    if (/\bphone\b/i.test(t)) {
      if (!number || !phoneOk(number)) return reply("What number should I share? Tell me the phone number.");
      return reply("I'd use a phone call for new meetings.", [
        { row: "link", patch: { conferencing: { ...p.conferencing, provider: "phone", phone: number } } },
      ]);
    }
    if (off || /\bno (?:link|video)\b/i.test(t)) {
      return p.conferencing.provider === "none"
        ? reply("I'm not adding a link already.")
        : reply("I'd stop adding a meeting link.", [
            { row: "link", patch: { conferencing: { ...p.conferencing, provider: "none" } } },
          ]);
    }
    return p.conferencing.provider === "video"
      ? reply("I already add a video link.")
      : reply("I'd add a video link to new meetings.", [
          { row: "link", patch: { conferencing: { ...p.conferencing, provider: "video" } } },
        ]);
  }
  return reply(
    'I can change your work hours, the time between meetings, how many times I offer and the meeting link. Try "I work 8 to 4 Monday to Thursday" or "15 minutes between meetings".',
  );
}

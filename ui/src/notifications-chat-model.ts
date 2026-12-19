import {
  briefAnswer,
  CHANNELS,
  type Channel,
  channelsOf,
  contentsWith,
  DEFAULT_APPROVAL,
  DEFAULT_BRIEF,
  DEFAULT_SCHEDULING,
  daysWords,
  LEVELS,
  type Level,
  type NotificationSettings,
  quietAnswer,
  type Source,
  type Span,
  spanOf,
  type Threshold,
  toggleChannel,
  topicsAnswer,
  waysWords,
} from "./notification-model";
import type { PageReply } from "./page-talk";

// What your AI employee says about the Notifications page, and what it answers when you talk to it. A change is a proposal until you say
// yes. It names the part of the sample the result shows in, so the page can scroll there and light it.

export type NotificationDo =
  | { k: "answer"; question: "brief" | "contents" | "topics" | "quiet"; value: string }
  | {
      k: "alerts";
      patch: {
        threshold?: Threshold;
        channels?: Record<Level, Channel[]>;
        emailFallback?: boolean;
        approvalChannel?: Channel[];
        schedulingChannel?: Channel[];
      };
    }
  | { k: "email"; on: boolean }
  | {
      k: "autowork";
      next: { mailReplies: boolean; meetingPrep: boolean; routineResults: boolean; followupDrafts: boolean };
    };

export interface NotificationChange {
  /** The row or sample the change shows in (`data-row` on the page). */
  row: "brief" | "alert" | "extras" | "alert-threshold";
  make: NotificationDo;
  /** What the setting held when the change was proposed: if it has changed since, it is asked again, not overwritten. */
  from?: string;
}

const reply = (text: string, changes?: NotificationChange[]): PageReply<NotificationChange> =>
  changes && changes.length > 0 ? { text, proposal: { changes } } : { text };

/** "8am", "7:30", "10 pm" as the 24-hour time the settings keep, or null. */
export function timeIn(text: string): string | null {
  if (/\bnoon\b/i.test(text)) return "12:00";
  if (/\bmidnight\b/i.test(text)) return "00:00";
  const m = /\b(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?\b/i.exec(text);
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2] ?? "0");
  const ap = m[3]?.toLowerCase();
  if (ap === "pm" && h < 12) h += 12;
  if (ap === "am" && h === 12) h = 0;
  if (h > 23 || min > 59) return null;
  return two(h, min);
}
const two = (h: number, m: number) => `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;

/** All the times in a sentence, in order. */
export function timesIn(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(/\b\d{1,2}(?:[:.]\d{2})?\s*(?:am|pm)?\b|\bnoon\b|\bmidnight\b/gi)) {
    const t = timeIn(m[0]);
    if (t) out.push(t);
  }
  return out;
}

export function spanWords(span: Span | null, days: readonly number[]): string {
  if (span === "weekdays") return "on weekdays";
  if (span === "weekends") return "at weekends";
  if (span === "daily") return "every day";
  return `on ${daysWords(days)}`;
}

/** What is set right now, in your AI employee's voice. */
export function notificationsSummary(s: NotificationSettings): string {
  const brief = s.brief
    ? `I send your morning brief at ${s.brief.time} ${spanWords(spanOf(s.brief.days), s.brief.days)}.`
    : "I don't send a morning brief.";
  const how =
    s.alerts.threshold === "urgent"
      ? "I only alert you when it's urgent."
      : s.alerts.threshold === "important"
        ? "I alert you about the important and urgent things."
        : "I alert you about everything I notice.";
  const quiet = s.quiet ? ` I stay quiet from ${s.quiet.start} to ${s.quiet.end}.` : "";
  return `${brief} ${how}${quiet}`;
}

const LEVEL_WORDS: [Level, RegExp][] = [
  ["urgent", /\b(?:urgent|critical)\b/i],
  ["important", /\b(?:time-sensitive|important)\b/i],
  ["watch", /\b(?:early|watch)\b/i],
];
const CHANNEL_WORDS: [Channel, RegExp][] = [
  ["text", /\b(?:text|texts|texting|sms)\b/i],
  ["email", /\be-?mail(?:s|ing)?\b/i],
  ["app", /\b(?:in the app|app)\b/i],
];
const SOURCE_WORDS: [Source, RegExp][] = [
  ["calendar", /\b(?:calendar|meetings)\b/i],
  ["deadlines", /\bdeadlines?\b/i],
  ["open_loops", /\b(?:waiting on|open loops|follow-?ups?)\b/i],
  ["email", /\b(?:important )?e-?mails?\b/i],
];

/** What a change is about, as it is now: only the parts of the settings the change touches. */
export function snapshot(make: NotificationDo, s: NotificationSettings): string {
  if (make.k === "answer") {
    const part = { brief: s.brief, contents: s.briefContents, topics: s.checkIns, quiet: s.quiet }[make.question];
    return JSON.stringify([make.question, part]);
  }
  if (make.k === "alerts") {
    const a = s.alerts;
    return JSON.stringify([
      "alerts",
      ...(make.patch.threshold !== undefined ? [a.threshold] : []),
      ...(make.patch.channels ? [a.channels] : []),
      ...(make.patch.emailFallback !== undefined ? [a.emailFallback] : []),
      ...(make.patch.approvalChannel ? [a.approvalChannel ?? DEFAULT_APPROVAL] : []),
      ...(make.patch.schedulingChannel ? [a.schedulingChannel ?? DEFAULT_SCHEDULING] : []),
    ]);
  }
  return JSON.stringify(make.k === "email" ? ["email", s.email] : ["autowork", s.autowork]);
}

/** The reply, with each change remembering what it was proposed against. */
export function notificationsReply(said: string, s: NotificationSettings): PageReply<NotificationChange> {
  const r = notificationsReplyRaw(said, s);
  if (!r.proposal) return r;
  return { ...r, proposal: { changes: r.proposal.changes.map((c) => ({ ...c, from: snapshot(c.make, s) })) } };
}

function notificationsReplyRaw(said: string, s: NotificationSettings): PageReply<NotificationChange> {
  const t = said.trim();
  const off = /\b(?:stop|no more|don't|do not|turn off|without|no|cancel|skip)\b/i.test(t);
  const on = /\b(?:turn on|start|send me|enable|add|begin)\b/i.test(t) && !off;

  // A question is answered, never taken as an order.
  if (
    /\?\s*$/.test(t) ||
    /^(?:why|what|how|when|where|who|which|can you|could you explain|do i|does|is|are)\b/i.test(t)
  ) {
    if (/(important|urgent|critical|alert|time-sensitive|early)/i.test(t)) {
      return reply(
        "Urgent can't wait, time-sensitive is worth knowing soon, and early signals are things to keep an eye on. Tell me how you'd like each to reach you.",
      );
    }
    return reply("Ask me anything about these, or tell me what to change.");
  }

  // The morning brief: on or off, the time, the days, what it covers.
  if (/\bbrief\b/i.test(t)) {
    const answer = (value: string, text: string): PageReply<NotificationChange> =>
      reply(text, [{ row: "brief", make: { k: "answer", question: "brief", value } }]);
    if (off && !/\b(?:leave|take|remove)\b/i.test(t) && !/\bfrom\b/i.test(t)) {
      return s.brief
        ? answer("no", "I'd stop sending your morning brief.")
        : reply("I'm not sending a morning brief right now.");
    }
    const contents = SOURCE_WORDS.find(([, re]) => re.test(t.replace(/\bbrief\b/i, "")));
    if (contents && /\b(?:add|include|put|leave|take|remove|drop|without|stop)\b/i.test(t) && !/\bat \d/i.test(t)) {
      const [source] = contents;
      const add = /\b(?:add|include|put)\b/i.test(t) && !/\b(?:leave|take|remove|drop|without|stop)\b/i.test(t);
      const next = contentsWith(s.briefContents, source, add);
      if (next === null) return reply("The brief needs at least one thing in it, so I'd leave it as it is.");
      if (s.briefContents.includes(source) === add)
        return reply(add ? "That's already in my brief." : "That's already out of my brief.");
      return reply(add ? "I'd add that to your brief." : "I'd leave that out of your brief.", [
        { row: "brief", make: { k: "answer", question: "contents", value: next } },
      ]);
    }
    const time = timesIn(t)[0];
    const span = /\bweekdays?\b/i.test(t)
      ? "weekdays"
      : /\bweekends?\b/i.test(t)
        ? "weekends"
        : /\b(?:every day|daily|each day)\b/i.test(t)
          ? "daily"
          : null;
    if (time || span) {
      const current = s.brief ?? { time: "07:30", days: [1, 2, 3, 4, 5] };
      const nextSpan = (span ?? spanOf(current.days) ?? "weekdays") as Span;
      const nextTime = time ?? current.time;
      if (s.brief && nextTime === s.brief.time && nextSpan === spanOf(s.brief.days))
        return reply("That's already when I send it.");
      return answer(briefAnswer(nextTime, nextSpan), `I'd send your brief at ${nextTime} ${spanWords(nextSpan, [])}.`);
    }
    if (on || !s.brief)
      return s.brief
        ? reply("I'm already sending your morning brief.")
        : answer(DEFAULT_BRIEF, "I'd send you a morning brief at 07:30 on weekdays.");
    return reply("I send it each morning. Tell me a time, the days, or what it should cover.");
  }

  // Quiet hours. The server reports none while they are switched off (QUIET_HOURS_ENABLED in convex/lib/holds.ts): there is nothing to
  // offer, so a mention gets one plain line, and the code below waits for the day they come back.
  if (/\bquiet\b/i.test(t)) {
    if (!s.quiet) return reply("I don't hold anything back overnight, so there are no quiet hours to set.");
    if (/\balerts?\b/i.test(t))
      return reply('Tell me when you want it quiet, for example "quiet hours from 10pm to 6am".');
    if (off && !/\b(?:from|between|at)\b/i.test(t)) {
      return s.quiet
        ? reply("I'd stop keeping quiet hours.", [
            { row: "alert", make: { k: "answer", question: "quiet", value: "no" } },
          ])
        : reply("I'm not keeping quiet hours right now.");
    }
    const [from, to] = timesIn(t);
    if (from && to) {
      const value = quietAnswer(from, to);
      if (value === null) return reply("Quiet hours need a start and an end that are different.");
      return reply(`I'd stay quiet from ${from} to ${to}.`, [
        { row: "alert", make: { k: "answer", question: "quiet", value } },
      ]);
    }
    if (!s.quiet && !from)
      return reply("I'd keep quiet hours from 23:00 to 07:00.", [
        { row: "alert", make: { k: "answer", question: "quiet", value: "23:00-07:00" } },
      ]);
    return reply('Tell me when, for example "quiet hours from 10pm to 7am".');
  }

  // Check-ins.
  if (/\bcheck[- ]?ins?\b|\bcheck in\b/i.test(t)) {
    const set = (value: string, text: string): PageReply<NotificationChange> =>
      reply(text, [{ row: "extras", make: { k: "answer", question: "topics", value } }]);
    if (off)
      return s.checkIns.enabled
        ? set("no", "I'd stop the weekly check-ins.")
        : reply("I'm not doing check-ins right now.");
    const about = /\babout\s+(.+)$/i
      .exec(t)?.[1]
      ?.replace(/\band\b/gi, ",")
      .replace(/[."]/g, "");
    if (about) {
      const value = topicsAnswer(about);
      if (value === null) return reply("Pick a different name for that topic.");
      return set(
        value,
        `I'd check in about ${about
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean)
          .join(", ")}.`,
      );
    }
    return s.checkIns.enabled
      ? reply("I already check in each week.")
      : set(topicsAnswer(s.checkIns.topics.join(",")) ?? "weekly", "I'd check in with you each week.");
  }

  // Where approval requests and scheduling messages reach you.
  const sched = /\bscheduling\b/i.test(t);
  const appr =
    /\bapproval (?:requests?|messages?|alerts?|texts?|emails?)\b|\bapprovals? (?:by|via|in|through|to|on)\b|\bapprove (?:requests?|messages?)\b|\b(?:asks?|asking|me) to approve\b/i.test(
      t,
    );
  const vias = CHANNEL_WORDS.filter(([, re]) => re.test(t)).map(([c]) => c);
  if (sched && appr && vias.length > 0)
    return reply("Do you mean your scheduling messages or your approval requests? Tell me one at a time.");
  const kind = sched ? "scheduling" : appr ? "approval" : null;
  if (kind && vias.length > 0) {
    const key = kind === "scheduling" ? "schedulingChannel" : "approvalChannel";
    const current = s.alerts[key] ?? (kind === "scheduling" ? DEFAULT_SCHEDULING : DEFAULT_APPROVAL);
    const noun = kind === "scheduling" ? "scheduling messages" : "approval requests";
    const want = !off;
    // The app always has them (the page says so), so a request to take them out of the app is not proposed.
    if (!want && vias.includes("app")) return reply(`Your ${noun} always show in the app, so I'd leave that on.`);
    if (vias.every((v) => current.includes(v) === want))
      return reply(want ? `Your ${noun} already reach you that way.` : `Your ${noun} don't go that way already.`);
    const next = vias.reduce((acc, v) => toggleChannel(acc, v, want), [...current]);
    if (next.length === 0) return reply(`Your ${noun} need at least one way to reach you, so I'd leave it.`);
    return reply(`I'd send your ${noun} by ${waysWords(next)}.`, [
      { row: "alert", make: { k: "alerts", patch: { [key]: next } } },
    ]);
  }

  // Which alerts reach you, and how.
  const level = LEVEL_WORDS.find(([, re]) => re.test(t))?.[0];
  const channel = CHANNEL_WORDS.find(([, re]) => re.test(t))?.[0];
  if (/\balerts?\b/i.test(t) && /\b(?:only|all|everything|important and urgent)\b/i.test(t) && !channel) {
    const threshold: Threshold =
      /\burgent\b|\bcritical\b/i.test(t) && !/important/i.test(t)
        ? "urgent"
        : /\ball\b|everything/i.test(t)
          ? "all"
          : "important";
    return s.alerts.threshold === threshold
      ? reply("That's already how I alert you.")
      : reply("I'd change what I alert you about.", [{ row: "alert", make: { k: "alerts", patch: { threshold } } }]);
  }
  if (channel === "text" && !level && off) {
    const chans = {
      watch: channelsOf(s.alerts.channels.watch),
      important: channelsOf(s.alerts.channels.important),
      urgent: channelsOf(s.alerts.channels.urgent),
    };
    if (![...chans.watch, ...chans.important, ...chans.urgent].includes("text"))
      return reply("I'm not texting you right now.");
    const drop = (list: Channel[]): Channel[] =>
      list.filter((c) => c !== "text").length > 0 ? list.filter((c) => c !== "text") : ["app"];
    return reply("I'd stop texting you alerts.", [
      {
        row: "alert",
        make: {
          k: "alerts",
          patch: {
            channels: { watch: drop(chans.watch), important: drop(chans.important), urgent: drop(chans.urgent) },
          },
        },
      },
    ]);
  }
  if (channel === "email" && !level && off && !/\b(?:if|when)\b/i.test(t)) {
    return s.email
      ? reply("I'd stop sending the email copy.", [{ row: "extras", make: { k: "email", on: false } }])
      : reply("I'm not sending the email copy right now.");
  }
  if (channel && level) {
    const chans = {
      watch: channelsOf(s.alerts.channels.watch),
      important: channelsOf(s.alerts.channels.important),
      urgent: channelsOf(s.alerts.channels.urgent),
    };
    const word = LEVELS.find((l) => l.value === level)?.label.toLowerCase() ?? level;
    const label = CHANNELS.find((c) => c.value === channel)?.label.toLowerCase() ?? channel;
    const want = !off;
    if (chans[level].includes(channel) === want)
      return reply(want ? `${word} alerts already reach you that way.` : `${word} alerts don't go that way already.`);
    const next = toggleChannel(chans[level], channel, want);
    if (next.length === 0) return reply("Each kind of alert needs at least one way to reach you, so I'd leave it.");
    return reply(want ? `I'd send ${word} alerts by ${label} too.` : `I'd stop sending ${word} alerts by ${label}.`, [
      { row: "alert", make: { k: "alerts", patch: { channels: { ...chans, [level]: next } } } },
    ]);
  }
  if (/\bemail\b/i.test(t) && /\b(?:if|when)\b.*\b(?:isn't|not|can't)\b/i.test(t)) {
    const want = !off;
    return s.alerts.emailFallback === want
      ? reply("That's already how it is.")
      : reply(want ? "I'd use email when another way isn't available." : "I'd stop falling back to email.", [
          { row: "alert", make: { k: "alerts", patch: { emailFallback: want } } },
        ]);
  }
  if (/\be-?mail(?:s)?\b.*\btoo\b|\btoo\b.*\be-?mail/i.test(t)) {
    const want = !off;
    return s.email === want
      ? reply("That's already how it is.")
      : reply(want ? "I'd send you an email too." : "I'd stop sending the email copy.", [
          { row: "extras", make: { k: "email", on: want } },
        ]);
  }

  // What I prepare on my own.
  const followups = /\bfollow-?ups?\b|\bnudges?\b.*\bno reply\b|\bunanswered\b/i.test(t);
  const results = /\broutine(?:s|'s)?\b.*\bresults?\b|\bresults?\b.*\broutines?\b/i.test(t);
  const replies = !followups && /\breplies\b|\breply\b/i.test(t);
  const notes = /\bmeeting notes\b|\bnotes\b/i.test(t);
  if ((replies || notes || followups || results) && /\b(?:prepar|draft|get)/i.test(t)) {
    const want = !off;
    const next = {
      ...s.autowork,
      ...(replies ? { mailReplies: want } : {}),
      ...(notes ? { meetingPrep: want } : {}),
      ...(followups ? { followupDrafts: want } : {}),
      ...(results ? { routineResults: want } : {}),
    };
    if (
      next.mailReplies === s.autowork.mailReplies &&
      next.meetingPrep === s.autowork.meetingPrep &&
      next.followupDrafts === s.autowork.followupDrafts &&
      next.routineResults === s.autowork.routineResults
    )
      return reply("That's already how it is.");
    return reply(want ? "I'd prepare that for you." : "I'd stop preparing that.", [
      { row: "extras", make: { k: "autowork", next } },
    ]);
  }

  if (/(what|why|mean)/i.test(t) && /(important|urgent|critical)/i.test(t)) {
    return reply(
      "Urgent can't wait, time-sensitive is worth knowing soon, and early signals are things to keep an eye on.",
    );
  }
  return s.quiet
    ? reply(
        'I can change your morning brief, check-ins, quiet hours and how alerts reach you. Try "send the brief at 8am", "text me urgent alerts" or "quiet hours from 10pm to 7am".',
      )
    : reply(
        'I can change your morning brief, check-ins and how alerts reach you. Try "send the brief at 8am" or "text me urgent alerts".',
      );
}

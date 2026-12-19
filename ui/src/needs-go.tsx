import { AnimatePresence, motion } from "motion/react";
import { Fragment, type ReactNode, useState } from "react";
import {
  BODY_KEYS,
  collapsed,
  lookAlikes,
  markWords,
  type Newlines,
  newlinesFor,
  paragraphs,
  plainLabel,
  type Segment,
  segments,
} from "./approval-text";
import { ID_KEYS, isHiddenKey, keyLabel, NAMING_KEYS, valueWords, whenWords } from "./card-words";
import type { ApprovalCardData } from "./data/approvals";
import { useLatestShot } from "./data/browser-shot";
import { useThreadData } from "./data/thread-source";
import { TIcon } from "./glyphs";
import { FADE } from "./motion";
import { fieldLabel } from "./profile-labels";
import { go } from "./router";
import "./needs-go.css";

// "<agent> needs your Go": the approvals this thread's run waits on, one card each, above the composer.
// A card is drawn from the approvals row only (convex/approvals.ts `pending`; step 1 spec, section 7). The
// exact input is shown in full as inert text, keys included, and only Approve and Reject act.

type Field = ApprovalCardData["fields"][number];
type Flag = ApprovalCardData["flags"][number];

// Only plain facts get words. The other flags (what it read, long codes, outside content) are handled on the server and never shown.
const FLAG_TEXT: Partial<Record<Flag, string>> = {
  new_recipient: "Someone you haven't written to before",
  repeat: "You already sent this",
  placeholder: "Has a part for you to fill in",
  claims_attachment: "Says a file is attached, but none is",
  odd_address: "An address that may have a typo",
};

// Every type but text, in words, so 1 and "1" or nothing and "null" never read alike. Text is in quotes.
const TYPE_TEXT: Record<Exclude<Field["type"], "string">, string> = {
  number: "number",
  bigint: "whole number",
  boolean: "yes or no",
  null: "nothing",
  bytes: "file data",
  array: "empty list",
  object: "empty group",
};

/** Keys are shorter than values, so they collapse sooner. */
const KEY_COLLAPSE_AT = 60;

export const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** One run of segments: a disguising character is a visible mark, right-to-left letters are fenced off, plain text is
 * plain. */
function Run({ segs }: { segs: Segment[] }) {
  return (
    <>
      {segs.map((s, i) =>
        "mark" in s ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: segments never reorder; position is the identity.
          <Fragment key={i}>
            <span className="needs-go-mark" title={s.mark}>
              {markWords(s.mark)}
            </span>
            {s.newline && "\n"}
          </Fragment>
        ) : "rtl" in s ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: as above.
          <Fragment key={i}>
            <span className="needs-go-mark">right to left</span>
            <bdi dir="rtl" className="needs-go-rtl">
              {s.rtl}
            </bdi>
          </Fragment>
        ) : (
          // biome-ignore lint/suspicious/noArrayIndexKey: as above.
          <span key={i}>{s.text}</span>
        ),
      )}
    </>
  );
}

/** Text with every disguising character shown as a visible mark, and right-to-left letters fenced off. Never
 * a link, never markup. `atEnd` is false for a start cut from a longer value; `strict` marks all non-ASCII;
 * `newlines` says whether an ordinary line break is a mark (one-line values) or just a break (a message body).
 * With `block`, blank lines split the text into real paragraphs. */
export function Inert({
  text,
  atEnd,
  strict,
  newlines,
  block,
}: {
  text: string;
  atEnd?: boolean;
  strict?: boolean;
  newlines?: Newlines;
  block?: boolean;
}) {
  const segs = segments(text, { atEnd, strict, newlines });
  if (!block) return <Run segs={segs} />;
  return (
    <>
      {paragraphs(segs).map((para, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: paragraphs never reorder; position is the identity.
        <p key={i} className="needs-go-para">
          <Run segs={para} />
        </p>
      ))}
    </>
  );
}

/** Untrusted text in a frame: long text collapses to its start and end, with its length, the marks the middle
 * hides and its fingerprint, until Show all. Show all only changes what this card draws. */
function Framed({
  text,
  fingerprint,
  at,
  className,
  testId,
  newlines,
  block,
}: {
  text: string;
  fingerprint: string;
  at?: number;
  className: string;
  testId?: string;
  newlines?: Newlines;
  block?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const short = open ? null : collapsed(text, at, newlines);
  const Wrap = block && !short ? "div" : "span";
  return (
    <>
      <Wrap className={className} dir="ltr" data-testid={testId}>
        {short ? (
          <>
            <Inert text={short.start} atEnd={false} newlines={newlines} />
            <span className="needs-go-gap"> … </span>
            <Inert text={short.end} newlines={newlines} />
          </>
        ) : (
          <Inert text={text} newlines={newlines} block={block} />
        )}
      </Wrap>
      {short && (
        <span className="needs-go-meta">
          {short.length.toLocaleString("en")} characters
          {short.hiddenMarks > 0 && ` · ${short.hiddenMarks.toLocaleString("en")} hidden marks`} · {fingerprint}{" "}
          <button type="button" className="needs-go-link" onClick={() => setOpen(true)}>
            Show all
          </button>
        </span>
      )}
    </>
  );
}

const lastKey = (path: Field["path"]): string | undefined => {
  const last = path[path.length - 1];
  return last && "key" in last ? last.key : undefined;
};

/** Where a value sits in the input: a plain word is shown as an ordinary label ("To", "Subject"); any other key stays
 * framed and inert like a value, since a key is untrusted text too. List positions are in words. */
function Path({ path }: { path: Field["path"] }) {
  return (
    <span className="needs-go-label">
      {path.map((step: any, i: any) => {
        const label = "key" in step ? (keyLabel(step.key) ?? plainLabel(step.key)) : null;
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: a path never reorders; position is the identity.
          <Fragment key={i}>
            {i > 0 && <span className="needs-go-sep"> › </span>}
            {"index" in step ? (
              `item ${(step.index + 1).toLocaleString("en")}`
            ) : label !== null ? (
              label
            ) : (
              <Framed text={step.key} fingerprint={step.fingerprint} at={KEY_COLLAPSE_AT} className="needs-go-key" />
            )}
          </Fragment>
        );
      })}
    </span>
  );
}

/** The keys that head a message, shown as To / Subject lines above its body. */
const MAIL_HEADERS = new Set(["to", "cc", "bcc", "subject"]);

function Lookalikes({ field }: { field: Field }) {
  return (
    <>
      {field.type === "string" &&
        lookAlikes(field.value).map((l) => (
          <span key={`${l.kind} ${l.written}`} className="needs-go-meta needs-go-warn">
            {l.kind === "letters" ? "Written as " : "Opens "}
            <Inert text={l.really} strict={l.kind === "letters"} />
          </span>
        ))}
    </>
  );
}

/** One input value, framed so nothing in it can pass for the card's own words. Any type but text is named. A line
 * break is a mark in a value that must be one line, and an ordinary break in a message body, where blank lines make
 * paragraphs. Look-alike addresses and links anywhere in it are shown as what they really are. */
function Value({ field }: { field: Field }) {
  const empty = field.type === "null" || field.type === "array" || field.type === "object";
  const key = lastKey(field.path);
  const body = field.type === "string" && key !== undefined && BODY_KEYS.has(key.toLowerCase());
  return (
    <div className="needs-go-field">
      {(field.path.length > 0 || field.type !== "string") && (
        <span className="needs-go-head-row">
          {field.path.length > 0 && <Path path={field.path} />}
          {field.type !== "string" && <span className="needs-go-type">{TYPE_TEXT[field.type]}</span>}
        </span>
      )}
      {!empty && (
        <Framed
          text={field.value}
          fingerprint={field.fingerprint}
          className={field.type === "string" ? "needs-go-value" : "needs-go-value bare"}
          testId="approval-value"
          newlines={newlinesFor(key)}
          block={body}
        />
      )}
      <Lookalikes field={field} />
    </div>
  );
}

/** One top-level key of the input and all the values under it, in order. */
type Row = { key: string | null; fields: Field[] };

/** The input as rows: the values under one top-level key sit together, so a list is one row, not one per item. */
function rowsOf(fields: Field[]): Row[] {
  const rows: Row[] = [];
  for (const f of fields) {
    const first = f.path[0];
    const key = first && "key" in first ? first.key : null;
    const last = rows[rows.length - 1];
    if (key !== null && last && last.key === key) last.fields.push(f);
    else rows.push({ key, fields: [f] });
  }
  return rows;
}

/** A row drawn in plain words: a well-known key holding one value, or a flat list of text. Anything else (a nested group, a list
 * of mixed things, a key we have no words for) is drawn exactly as it is, key and all. */
function isPlainRow(row: Row): boolean {
  if (row.key === null || keyLabel(row.key) === null) return false;
  const [only] = row.fields;
  if (row.fields.length === 1 && only?.path.length === 1) return true;
  return row.fields.every((f, i) => {
    const step = f.path[1];
    return f.path.length === 2 && f.type === "string" && step !== undefined && "index" in step && step.index === i;
  });
}

/** What a plain row has to show: nothing for "nothing" (a setting left alone), "None" for an empty list. */
const isBlank = (row: Row) => row.fields.length === 1 && row.fields[0]?.type === "null";

/** One value of a plain row. A fixed value is our words; text is framed and inert. */
function PlainItem({
  field,
  rowKey,
  newlines,
  block,
}: {
  field: Field;
  rowKey: string;
  newlines: Newlines;
  block?: boolean;
}) {
  if (field.type === "boolean") return <span className="needs-go-word">{field.value === "true" ? "Yes" : "No"}</span>;
  if (field.type === "number" || field.type === "bigint") return <span className="needs-go-word">{field.value}</span>;
  if (field.type === "array" || field.type === "object") return <span className="needs-go-word">None</span>;
  const words = valueWords(rowKey, field.value) ?? whenWords(rowKey, field.value);
  if (words !== null) return <span className="needs-go-word">{words}</span>;
  return (
    <Framed
      text={field.value}
      fingerprint={field.fingerprint}
      className="needs-go-value"
      testId="approval-value"
      newlines={newlines}
      block={block}
    />
  );
}

function PlainRow({ row }: { row: Row }) {
  const key = row.key ?? "";
  const body = row.fields.length === 1 && BODY_KEYS.has(key.toLowerCase());
  return (
    <div className="needs-go-field" data-testid="plain-row">
      <span className="needs-go-head-row">
        <span className="needs-go-label">{keyLabel(key)}</span>
      </span>
      <div className={row.fields[0]?.path.length === 2 ? "needs-go-list" : undefined}>
        {row.fields.map((f) => (
          <Fragment key={JSON.stringify(f.path)}>
            <PlainItem field={f} rowKey={key} newlines={newlinesFor(key)} block={body} />
            <Lookalikes field={f} />
          </Fragment>
        ))}
      </div>
    </div>
  );
}

/** A list of rows of text (a spreadsheet's rows): every cell is a string at [key, row, column]. */
function isGrid(row: Row): boolean {
  return (
    row.key !== null &&
    GRID_KEYS.has(row.key) &&
    row.fields.length > 1 &&
    row.fields.every((f) => {
      const [, r, c] = f.path;
      return (
        f.path.length === 3 && f.type === "string" && r !== undefined && "index" in r && c !== undefined && "index" in c
      );
    })
  );
}

const GRID_KEYS = new Set(["rows", "values"]);

/** Rows of cells as a small table. The first row names the columns; each cell stays framed and inert text. */
function Grid({ row }: { row: Row }) {
  const lines: Field[][] = [];
  for (const f of row.fields) {
    const r = f.path[1];
    if (!r || !("index" in r)) continue;
    const line = lines[r.index] ?? [];
    line.push(f);
    lines[r.index] = line;
  }
  const [head, ...body] = lines.filter((l) => l !== undefined);
  const cell = (f: Field) => (
    <>
      <Framed
        text={f.value}
        fingerprint={f.fingerprint}
        className="needs-go-cell"
        testId="approval-value"
        newlines="mark"
      />
      <Lookalikes field={f} />
    </>
  );
  return (
    <div className="needs-go-field" data-testid="grid-row">
      <span className="needs-go-head-row">
        <span className="needs-go-label">{keyLabel(row.key ?? "") ?? "Rows"}</span>
      </span>
      <div className="needs-go-table-wrap">
        <table className="needs-go-table">
          <thead>
            <tr>
              {(head ?? []).map((f) => (
                <th key={JSON.stringify(f.path)}>{cell(f)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {body.map((l) => (
              <tr key={JSON.stringify(l[0]?.path)}>
                {l.map((f) => (
                  <td key={JSON.stringify(f.path)}>{cell(f)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** A message laid out as a message: To, Cc and Subject on labelled lines, then the body as paragraphs. */
function MailPreview({ headers, body }: { headers: Row[]; body: Field | undefined }) {
  return (
    <div className="needs-go-mail" data-testid="mail-preview">
      {headers.map((row) => (
        <div className="needs-go-mail-row" key={row.key}>
          <span className="needs-go-mail-label">
            <span className="needs-go-label">{keyLabel(row.key ?? "")}</span>
          </span>
          <span className="needs-go-mail-cell needs-go-list">
            {row.fields.map((f) => (
              <Fragment key={JSON.stringify(f.path)}>
                <Framed
                  text={f.value}
                  fingerprint={f.fingerprint}
                  className="needs-go-mail-value"
                  testId="approval-value"
                  newlines="mark"
                />
                <Lookalikes field={f} />
              </Fragment>
            ))}
          </span>
        </div>
      ))}
      {body && (
        <div className="needs-go-mail-body">
          <Framed
            text={body.value}
            fingerprint={body.fingerprint}
            className="needs-go-mail-text"
            testId="approval-value"
            newlines="plain"
            block
          />
          <Lookalikes field={body} />
        </div>
      )}
    </div>
  );
}

/** The amount typed on a card that can't confirm its total, as the backend reads it, or null while it isn't an amount (convex/lib/costAnswer.ts). */
export function costTyped(raw: string): string | null {
  const m = /^([£$€])?\s?(\d{1,7}(?:[.,]\d{1,2})?)$/.exec(raw.trim());
  if (!m || Number((m[2] ?? "").replace(",", ".")) <= 0) return null;
  return raw.trim();
}

/** A payment act: a tool that pays. Its card says so, and nothing it lists is sent. */
export function isPaymentCard(card: Pick<ApprovalCardData, "tool">): boolean {
  return /(^|_)pay(_|$)/.test(card.tool);
}

/** A payment's fields as a short list with plain labels (Amount, Card, To), not the raw keys. */
function PaymentRows({ fields }: { fields: Field[] }) {
  return (
    <dl className="needs-go-payment">
      {fields.map((f) => {
        const key = lastKey(f.path) ?? "";
        return (
          <div key={JSON.stringify(f.path)} className="needs-go-payment-row">
            <dt>{fieldLabel(key)}</dt>
            <dd>{f.type === "string" ? f.value : ""}</dd>
          </div>
        );
      })}
    </dl>
  );
}

/** A calendar event the assistant wants to add. */
export function isEventCard(card: Pick<ApprovalCardData, "tool">): boolean {
  return card.tool === "calendar.create_event";
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const LOCAL = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/;
/** Every key a create-event input holds today. Any other key means there is more to see than the summary says. */
const EVENT_KEYS = new Set([
  "title",
  "start",
  "end",
  "timeZone",
  "attendees",
  "location",
  "meetingLink",
  "calendarId",
  "connectionId",
  "Title",
  "When",
  "Guests",
  "Where",
  "Description",
  "Calendar",
  "Video call",
]);

function clock(h: number, m: number): string {
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}${m === 0 ? "" : `:${String(m).padStart(2, "0")}`} ${h < 12 ? "am" : "pm"}`;
}

type Wall = { y: number; mo: number; d: number; h: number; mi: number };

/** A local time as written, or null when it isn't one (wrong shape, or a month, day, hour or minute that doesn't exist). */
function wallOf(text: string): Wall | null {
  const m = LOCAL.exec(text);
  if (!m) return null;
  const [y, mo, d, h, mi, sec] = [m[1], m[2], m[3], m[4], m[5], m[6] ?? "0"].map(Number) as number[] as [
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  const day = new Date(Date.UTC(y, mo - 1, d));
  if (mo < 1 || mo > 12 || day.getUTCMonth() !== mo - 1 || day.getUTCDate() !== d) return null;
  if (h > 23 || mi > 59 || sec > 59) return null;
  return { y, mo, d, h, mi };
}

/** "Wed 4 Nov, 7 pm to 7:30 pm" from two local times as written. Null when either isn't a real local time or the end is not after
 * the start, so the card then shows the written words instead. */
export function whenText(start: string, end: string): string | null {
  const a = wallOf(start);
  const b = wallOf(end);
  if (!a || !b) return null;
  const at = (w: Wall) => Date.UTC(w.y, w.mo - 1, w.d, w.h, w.mi);
  if (at(b) <= at(a)) return null;
  const head = `${DAYS[new Date(at(a)).getUTCDay()]} ${a.d} ${MONTHS[a.mo - 1]}`;
  const same = a.y === b.y && a.mo === b.mo && a.d === b.d;
  const tail = same ? clock(b.h, b.mi) : `${b.d} ${MONTHS[b.mo - 1]}, ${clock(b.h, b.mi)}`;
  return `${head}, ${clock(a.h, a.mi)} to ${tail}`;
}

/** "London time" for Europe/London; null for the zone this browser is in (the owner's own), so only a different zone is named. */
export function zoneNote(
  zone: string | null,
  own: string = Intl.DateTimeFormat().resolvedOptions().timeZone,
): string | null {
  if (zone === null || zone === own) return null;
  const city = zone.split("/").pop()?.replace(/_/g, " ") ?? zone;
  return `${city} time`;
}

/** A value of the summary, framed and fingerprinted like the exact list, with the look-alike warning under it. */
function Shown({ field, newlines = "mark" }: { field: Field; newlines?: Newlines }) {
  return (
    <>
      <Framed
        text={field.value}
        fingerprint={field.fingerprint}
        className="needs-go-value"
        testId="approval-value"
        newlines={newlines}
      />
      <Lookalikes field={field} />
    </>
  );
}

/** An event in words: Title, When, Who, Where. No ids, zones in the owner's own zone or yes/no switches. Anything the summary can't say
 * (another calendar, another zone, a field it doesn't know) is said on the card; "Show exact details" has every field. */
function EventRows({ fields }: { fields: Field[] }) {
  const [exact, setExact] = useState(false);
  const top = (key: string) => fields.find((f) => f.path.length === 1 && lastKey(f.path) === key);
  const str = (key: string) => {
    const f = top(key);
    return f?.type === "string" && f.value.trim() !== "" ? f : null;
  };
  // The server may already say the event in words (Title, When, Guests, Where, Calendar, Video call); both shapes read the same here.
  const said = str("When");
  const title = str("title") ?? str("Title");
  const start = str("start");
  const end = str("end");
  const when = start && end ? whenText(start.value, end.value) : said ? said.value : null;
  const zone = zoneNote(str("timeZone")?.value ?? null);
  const guests = fields.filter(
    (f) =>
      f.path.length === 2 &&
      f.path[0] &&
      "key" in f.path[0] &&
      (f.path[0].key === "attendees" || f.path[0].key === "Guests"),
  );
  const where = str("location") ?? str("Where");
  const calendar = str("calendarId") ?? str("Calendar");
  const note = str("Description");
  const call = top("meetingLink")?.value === "true" || str("Video call") !== null;
  const extra = fields.some((f) => {
    const first = f.path[0];
    return first !== undefined && "key" in first && !EVENT_KEYS.has(first.key);
  });
  const row = (label: string, body: ReactNode) => (
    <div className="needs-go-payment-row">
      <dt>{label}</dt>
      <dd>{body}</dd>
    </div>
  );
  return (
    <>
      <dl className="needs-go-payment" data-testid="event-rows" aria-label="Event">
        {row("Title", title ? <Shown field={title} /> : "(none)")}
        {row(
          "When",
          when !== null ? (
            <>
              {when}
              {zone && ` (${zone})`}
            </>
          ) : start && end ? (
            <>
              <Shown field={start} /> to <Shown field={end} />
              {zone && ` (${zone})`}
            </>
          ) : (
            "(not clear)"
          ),
        )}
        {row(
          "Who",
          guests.length === 0
            ? "Just you"
            : guests.map((g, i) => (
                <Fragment key={JSON.stringify(g.path)}>
                  {i > 0 && " "}
                  {g.type === "string" ? <Shown field={g} /> : "(unclear)"}
                </Fragment>
              )),
        )}
        {where !== null && row("Where", <Shown field={where} />)}
        {note !== null && row("Description", <Shown field={note} />)}
        {calendar !== null && row("Calendar", <Shown field={calendar} />)}
        {call && row("Video call", "A link is added")}
        {extra && row("More", "There are more details under Show exact details.")}
      </dl>
      <button
        type="button"
        className="needs-go-link"
        aria-expanded={exact}
        aria-controls="event-exact"
        onClick={() => setExact((v) => !v)}
      >
        {exact ? "Hide exact details" : "Show exact details"}
      </button>
      {exact && (
        <div id="event-exact">
          <Fields fields={fields} />
        </div>
      )}
    </>
  );
}

/** The card's fields: a message becomes a preview; the well-known parts read as labelled lines in plain words; anything else is
 * drawn as it is, key and all. */
function Fields({ fields }: { fields: Field[] }) {
  const all = rowsOf(fields);
  const named = all.some((r) => r.key !== null && NAMING_KEYS.has(r.key.toLowerCase()));
  const rows = all.filter(
    (r) =>
      !(r.key !== null && isHiddenKey(r.key)) &&
      !(named && r.key !== null && ID_KEYS.has(r.key)) &&
      !(isPlainRow(r) && isBlank(r)),
  );
  const strings = (r: Row) => r.fields.every((f) => f.type === "string");
  const headers = rows.filter(
    (r) => r.key !== null && MAIL_HEADERS.has(r.key.toLowerCase()) && isPlainRow(r) && strings(r),
  );
  const mail = headers.length > 0;
  const bodyRow = mail
    ? rows.find((r) => r.key !== null && BODY_KEYS.has(r.key.toLowerCase()) && r.fields.length === 1 && strings(r))
    : undefined;
  const rest = rows.filter((r) => !(mail && (headers.includes(r) || r === bodyRow)));
  return (
    <div className="needs-go-fields">
      {mail && <MailPreview headers={headers} body={bodyRow?.fields[0]} />}
      {rest.map((r) =>
        isGrid(r) ? (
          <Grid key={r.key} row={r} />
        ) : isPlainRow(r) ? (
          <PlainRow key={r.key} row={r} />
        ) : (
          r.fields.map((f) => <Value key={JSON.stringify(f.path)} field={f} />)
        ),
      )}
    </div>
  );
}

/** Only a warning that affects the owner is shown: content taken from outside their own data, or a defect in what would go out. */
const SHOWN_FLAGS = new Set<Flag>(["placeholder", "claims_attachment", "repeat", "odd_address"]);
const isShownFlag = (f: Flag) => SHOWN_FLAGS.has(f);

/** A card's flags: only the plain ones are drawn (see SHOWN_FLAGS). */
function flagsOf(card: ApprovalCardData): Flag[] {
  return card.flags;
}

/** The warnings a card carries, in words: shown on a closed card's line as small tags. */
export function flagTexts(card: ApprovalCardData): string[] {
  return flagsOf(card)
    .filter(isShownFlag)
    .map((f) => FLAG_TEXT[f])
    .filter((t): t is string => !!t);
}

/** "See the page" on a held browser request: the newest picture of the page the agent is on, to look at and nothing more. It is a picture, so
 * there is nothing to click or type into, and no way into the page from here. Asked for only once the owner opens it. */
function SeeThePage({ runId }: { runId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="needs-go-page">
      <button type="button" className="needs-go-always" aria-expanded={open} onClick={() => setOpen((was) => !was)}>
        {open ? "Hide the page" : "See the page"}
      </button>
      {open && <PageShot runId={runId} />}
    </div>
  );
}

function PageShot({ runId }: { runId: string }) {
  const shot = useLatestShot(runId);
  if (!shot) return <p className="needs-go-reason">There is no picture of the page yet.</p>;
  return <img className="needs-go-page-shot" src={shot.url} alt="The page the request came from" draggable={false} />;
}

/** One act's words, source context, flags, draft and "Nothing sent yet." Shared by a single card and each item of a
 * combined card, so an item shows what its own card would show (Sol r1 F1). */
function CardBody({ card, compact }: { card: ApprovalCardData; compact?: boolean }) {
  // A Magic browser step is one plain line: no raw rows, no "came up while reading", a warning only when the words really came from outside (owner, 5 Nov).
  const line = browserLine(card);
  if (line) {
    // The line is the default. A warning that the backend raised because the words really came from outside still shows under it.
    // A sign-in with the saved login is one plain sentence: the login only types on its own site, so there is nothing more to weigh.
    const plain = isSignIn(card.tool);
    const warn = compact || plain ? [] : flagsOf(card).filter(isShownFlag);
    return (
      <>
        <p className="needs-go-reason">{line}</p>
        {warn.length > 0 && (
          <ul className="needs-go-flags">
            {warn.map((f) => (
              <li key={f}>{FLAG_TEXT[f]}</li>
            ))}
          </ul>
        )}
        {!compact && card.tool === "browser.release" && <SeeThePage runId={card.runId} />}
      </>
    );
  }
  // A compact card sits under a line that already shows the warnings as tags.
  const flags = compact ? [] : flagsOf(card).filter(isShownFlag);
  // The earlier send is named by its own line below (with its time), so the flag's bare words aren't shown beside it.
  const shown = card.repeatClock == null ? flags : flags.filter((f) => f !== "repeat");
  return (
    <>
      {card.subagent && <p className="needs-go-reason">While working on part of this</p>}
      {shown.length > 0 && (
        <ul className="needs-go-flags">
          {shown.map((f) => (
            <li key={f}>{FLAG_TEXT[f]}</li>
          ))}
        </ul>
      )}
      {isPaymentCard(card) ? (
        <PaymentRows fields={card.fields} />
      ) : isEventCard(card) ? (
        <EventRows fields={card.fields} />
      ) : (
        <Fields fields={card.fields} />
      )}
      {card.repeatClock != null && (
        <p className="needs-go-notsent">{`You already sent this at ${card.repeatClock}.`}</p>
      )}
      {card.notSent && isPaymentCard(card) && <p className="needs-go-notsent">Nothing paid yet.</p>}
    </>
  );
}

const BROWSER_TOOL = /^(browser|onepassword)\./;
const isSignIn = (tool: string) => tool === "browser.sign_in" || tool === "onepassword.fill_logins";

/** The one plain line for a Magic browser card, or null for any other card. A held request's line comes from the request itself. */
export function browserLine(
  card: Pick<ApprovalCardData, "tool" | "why"> & { releaseLine?: string | null },
): string | null {
  if (!BROWSER_TOOL.test(card.tool) || isPaymentCard(card)) return null;
  const context = card.why.kind === "reading" ? card.why.context : "";
  const host = /\bon ((?:[a-z0-9-]+\.)+[a-z]{2,})\b/i.exec(context)?.[1]?.replace(/^www\./i, "");
  const where = host ? ` on ${host}` : "";
  if (isSignIn(card.tool)) return `Pemblo wants to sign you in${host ? ` to ${host}` : ""}.`;
  // A held send, payment or post says what and where from the held request itself (the backend's own line); with none, the full card shows.
  if (card.tool === "browser.release") return card.releaseLine?.trim() ? card.releaseLine : null;
  return `Pemblo wants to continue${where}.`;
}

export function ApprovalCard({
  card,
  agent,
  busy,
  onDecide,
  onAlwaysAllow,
  compact,
}: {
  card: ApprovalCardData;
  agent: string;
  busy: "approve" | "reject" | null;
  onDecide: (approve: boolean, cost?: string) => void;
  // Set when the card offers "Always allow this" (a clean run's act): the setting is saved, then this card is approved (E5).
  onAlwaysAllow?: () => void;
  /** Opened from a line that already says who is asking, the title and the warnings: start at what was asked. */
  compact?: boolean;
}) {
  const who = `${agent} needs your Go`;
  const [typed, setTyped] = useState("");
  const unchecked = (card as { costUnchecked?: boolean }).costUnchecked === true;
  const mentions = (card as { costMentions?: string | null }).costMentions ?? null;
  const unreadable = unchecked && (card as { costUnreadable?: boolean }).costUnreadable === true;
  const typedCost = costTyped(typed);
  return (
    <motion.section className="needs-go" aria-label={who} {...FADE}>
      {!compact && (
        <>
          <header className="needs-go-head">
            <span className="needs-go-kicker">
              <TIcon name="chevronDown" size={14} />
              {who}
            </span>
          </header>
          {/* A Magic browser card is the header and its one plain sentence: the title would only say it twice. */}
          {browserLine(card) === null && <p className="needs-go-question">{sentence(card.title)}</p>}
        </>
      )}
      <CardBody card={card} compact={compact} />
      {unreadable && (
        <div className="needs-go-cost" data-testid="cost-unreadable">
          <p className="needs-go-cost-head">Pemblo can't read this page's total</p>
          <p className="needs-go-cost-note">Take control to finish it yourself.</p>
        </div>
      )}
      {unchecked && !unreadable && (
        <div className="needs-go-cost" data-testid="cost-ask">
          <p className="needs-go-cost-head">Pemblo can't confirm the total</p>
          {mentions && <p className="needs-go-cost-note">{mentions}</p>}
          <p className="needs-go-cost-note">
            This may cost money, and Pemblo can't tell how much. Check the page, then say what it costs.
          </p>
          <label className="needs-go-cost-field">
            <span>What it costs</span>
            <input
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="5.00"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
            />
          </label>
        </div>
      )}
      <div className="needs-go-options decide" role="group" aria-label="Choose one">
        {unreadable ? null : unchecked ? (
          <>
            <button
              type="button"
              className="needs-go-option primary"
              disabled={busy !== null || typedCost === null}
              onClick={() => typedCost !== null && onDecide(true, typedCost)}
            >
              {busy === "approve" ? "…" : "Send, it costs"}
            </button>
            <button
              type="button"
              className="needs-go-option primary"
              disabled={busy !== null}
              onClick={() => onDecide(true, "free")}
            >
              Send, it costs nothing
            </button>
          </>
        ) : (
          <button
            type="button"
            className="needs-go-option primary"
            disabled={busy !== null}
            onClick={() => onDecide(true)}
          >
            {busy === "approve" ? "…" : "Approve"}
          </button>
        )}
        <button type="button" className="needs-go-option" disabled={busy !== null} onClick={() => onDecide(false)}>
          {busy === "reject" ? "…" : "Reject"}
        </button>
        {card.canAlwaysAllow && onAlwaysAllow && !unchecked && (
          <button type="button" className="needs-go-always" disabled={busy !== null} onClick={onAlwaysAllow}>
            Always allow this
          </button>
        )}
      </div>
    </motion.section>
  );
}

/** The acts one turn asked on one combined card (E1b): one answer covers all of them. Each act shows its own draft. */
export function BundleCard({
  cards,
  agent,
  busy,
  onDecide,
  compact,
}: {
  cards: ApprovalCardData[];
  agent: string;
  busy: "approve" | "reject" | null;
  onDecide: (approve: boolean) => void;
  /** Opened from a line that already says who is asking and how many actions: start at the first action. */
  compact?: boolean;
}) {
  return (
    <motion.section className="needs-go" aria-label={`${agent} needs your Go`} {...FADE}>
      {!compact && (
        <>
          <header className="needs-go-head">
            <span className="needs-go-kicker">
              <TIcon name="chevronDown" size={14} />
              {`${agent} needs your Go`}
            </span>
          </header>
          <p className="needs-go-question">{`${cards.length.toLocaleString("en")} actions, one answer for all of them`}</p>
        </>
      )}
      {cards.map((card) => (
        <div className="needs-go-item" key={card._id} data-testid="bundle-item">
          <p className="needs-go-question">{sentence(card.title)}</p>
          <CardBody card={card} compact={compact} />
        </div>
      ))}
      <div className="needs-go-options decide" role="group" aria-label="Choose one">
        <button
          type="button"
          className="needs-go-option primary"
          disabled={busy !== null}
          onClick={() => onDecide(true)}
        >
          {busy === "approve" ? "…" : "Approve all"}
        </button>
        <button type="button" className="needs-go-option" disabled={busy !== null} onClick={() => onDecide(false)}>
          {busy === "reject" ? "…" : "Reject all"}
        </button>
      </div>
    </motion.section>
  );
}

/** The cards for one thread, oldest first. The acts one turn asked share one bundleId and show as one card (E1b). A
 * decision goes through approvals.decide, once per press; a failure shows on the app's one problem line (data/actions.ts). */
const NONE = () => 0;

// A reply can point at a card that waits in another thread. With no card of its own, this thread says where to find it.
function Elsewhere({ count }: { count: number }) {
  return (
    <p className="needs-go-elsewhere">
      {count === 1
        ? "1 request is waiting for your Go in another thread."
        : `${count} requests are waiting for your Go in other threads.`}{" "}
      <button type="button" className="needs-go-elsewhere-open" onClick={() => go({ name: "inbox" })}>
        Open Needs action
      </button>
    </p>
  );
}

export function NeedsGo({ agent, threadId }: { agent: string; threadId: string }) {
  const { useThreadApprovals, useWaitingElsewhere, actions } = useThreadData();
  const cards = useThreadApprovals(threadId);
  const elsewhere = (useWaitingElsewhere ?? NONE)(threadId);
  // Per card, so one card's answer finishing never re-enables another card that is still being answered.
  const [busy, setBusy] = useState<Record<string, "approve" | "reject">>({});
  const decide = async (card: ApprovalCardData, approve: boolean, cost?: string) => {
    setBusy((b) => ({ ...b, [card._id]: approve ? "approve" : "reject" }));
    try {
      await (cost === undefined ? actions.decide(card._id, approve) : actions.decide(card._id, approve, cost));
    } finally {
      setBusy(({ [card._id]: _done, ...rest }) => rest);
    }
  };
  // The setting first, then this card's approval: if saving the setting fails, nothing is approved.
  const alwaysAllow = async (card: ApprovalCardData) => {
    await actions.setAlwaysAllow(card.agentKey, card.tool);
    await decide(card, true);
  };
  // One entry per card or per combined card, in the order the first of each was asked.
  const groups: ApprovalCardData[][] = [];
  const byBundle = new Map<string, ApprovalCardData[]>();
  for (const card of cards) {
    if (card.bundleId == null) {
      groups.push([card]);
      continue;
    }
    const existing = byBundle.get(card.bundleId);
    if (existing) existing.push(card);
    else {
      const group = [card];
      byBundle.set(card.bundleId, group);
      groups.push(group);
    }
  }
  if (groups.length === 0 && elsewhere > 0) return <Elsewhere count={elsewhere} />;
  return (
    <AnimatePresence initial={false}>
      {groups.map((group) => {
        const [first] = group;
        if (!first) return null;
        // A decision on a combined card goes through its first card: approvals.decide answers every card in the bundle.
        if (group.length === 1) {
          return (
            <ApprovalCard
              key={first._id}
              card={first}
              agent={agent}
              busy={busy[first._id] ?? null}
              onDecide={(approve, cost) => void decide(first, approve, cost)}
              onAlwaysAllow={() => void alwaysAllow(first)}
            />
          );
        }
        return (
          <BundleCard
            key={first.bundleId ?? first._id}
            cards={group}
            agent={agent}
            busy={busy[first._id] ?? null}
            onDecide={(approve) => void decide(first, approve)}
          />
        );
      })}
    </AnimatePresence>
  );
}

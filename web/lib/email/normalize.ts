// Normalise inbound mail (raw MIME or provider JSON) into NormalizedEmail.
import { decodeWords, htmlToText, type MimeHeaders, parseMime } from "./mime";
import type { AuthResult, EmailAuth, InboundMessage, NormalizedEmail } from "./types";

export const MAX_TEXT_CHARS = 8_000;
export const MAX_SUBJECT_CHARS = 200;

/** Short code alphabet: no 0/O, 1/I/L, U. */
export const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTVWXYZ";
const CODE_RE = new RegExp(`\\bKAO-([${CODE_ALPHABET}]{6})\\b`, "i");
const PLUS_RE = new RegExp(`\\+kao-([${CODE_ALPHABET}]{6})@`, "i");

/** Parse one address header value. Returns the bare lower-case address and the display name. */
export function parseAddress(value: string | undefined): { address: string; name?: string } | null {
  if (!value) return null;
  const decoded = decodeWords(value);
  const angle = /<([^<>\s]+@[^<>\s]+)>/.exec(decoded);
  const address = (angle?.[1] ?? /[^\s<>,;"]+@[^\s<>,;"]+/.exec(decoded)?.[0])?.toLowerCase();
  if (!address || !/^[^@\s]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(address)) return null;
  const name = angle ? decoded.slice(0, angle.index).trim().replace(/^"|"$/g, "") || undefined : undefined;
  return { address, name };
}

export function parseAddressList(value: string | undefined): string[] {
  if (!value) return [];
  return (value.match(/(?:[^,"]+|"[^"]*")+/g) ?? [])
    .map((v) => parseAddress(v)?.address)
    .filter((a): a is string => !!a);
}

/** Message-IDs in a header value, with angle brackets. */
export function parseMessageIds(value: string | undefined): string[] {
  if (!value) return [];
  return (value.match(/<[^<>\s]+>/g) ?? []).slice(0, 50);
}

export function normalizeMessageId(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const ids = parseMessageIds(value);
  if (ids[0]) return ids[0];
  const bare = value.trim();
  return /^[^<>\s]+@[^<>\s]+$/.test(bare) ? `<${bare}>` : undefined;
}

const FORWARD_MARK = /^\s*(-{2,}\s*(Forwarded message|Message transféré|Original Message|Message d'origine)\s*-{2,}|Begin forwarded message:|Début du message réexpédié\s*:)/im;

/** The forwarded part of a body (below the forward marker), cut to 4000 chars. Untrusted data. */
export function forwardedPart(body: string): string | undefined {
  const m = FORWARD_MARK.exec(body.replace(/\r\n/g, "\n"));
  if (!m || m.index === undefined) return undefined;
  const rest = body.replace(/\r\n/g, "\n").slice(m.index + m[0].length).trim();
  return rest ? rest.slice(0, 4000) : undefined;
}

/** Remove quoted history and signatures so Tom reads only the new text. */
export function stripQuoted(text: string): string {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];
  for (const line of lines) {
    if (/^\s*>/.test(line)) continue;
    if (/^On .+wrote:\s*$/i.test(line) || /^Le .+a écrit\s*:\s*$/i.test(line)) break;
    if (/^-{2,}\s*Original Message\s*-{2,}/i.test(line) || /^-{2,}\s*Message d'origine/i.test(line)) break;
    if (/^-{2,}\s*(Forwarded message|Message transféré)/i.test(line) || /^(Begin forwarded message|Début du message réexpédié)\s*:/i.test(line)) break;
    if (/^From: .+/.test(line) && out.length > 0 && out[out.length - 1].trim() === "") break;
    if (line === "-- ") break;
    out.push(line);
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

export function extractCaseCode(parts: { subject?: string; text?: string; to?: string[] }): string | undefined {
  for (const addr of parts.to ?? []) {
    const m = PLUS_RE.exec(addr);
    if (m) return m[1].toUpperCase();
  }
  const s = parts.subject ? CODE_RE.exec(parts.subject) : null;
  if (s) return s[1].toUpperCase();
  const t = parts.text ? CODE_RE.exec(parts.text.slice(0, 4_000)) : null;
  return t ? t[1].toUpperCase() : undefined;
}

function authValue(v: string | undefined | null): AuthResult {
  const s = (v ?? "").toLowerCase();
  if (s === "pass") return "pass";
  if (s === "fail" || s === "softfail" || s === "permerror") return "fail";
  if (s === "none" || s === "neutral" || s === "gray" || s === "temperror") return "gray";
  return "unknown";
}

/** Read spf/dkim/dmarc from Authentication-Results headers written by the receiving provider. */
export function parseAuthResults(values: string[] | undefined): EmailAuth {
  const auth: EmailAuth = { spf: "unknown", dkim: "unknown", dmarc: "unknown" };
  for (const v of values ?? []) {
    for (const key of ["spf", "dkim", "dmarc"] as const) {
      const m = new RegExp(`\\b${key}=([a-z]+)`, "i").exec(v);
      if (m && auth[key] !== "pass") auth[key] = authValue(m[1]);
    }
  }
  return auth;
}

export function providerAuth(a: { spf?: string | null; dkim?: string | null; dmarc?: string | null } | null | undefined): EmailAuth {
  return { spf: authValue(a?.spf), dkim: authValue(a?.dkim), dmarc: authValue(a?.dmarc) };
}

function cleanSubject(s: string | undefined): string {
  return decodeWords(s ?? "").replace(/[\r\n\t]+/g, " ").trim().slice(0, MAX_SUBJECT_CHARS);
}

function firstHeaders(h: MimeHeaders): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(h.all)) if (v[0] !== undefined) out[k] = v[0];
  return out;
}

export interface FieldInput {
  from: string;
  to: string[];
  cc?: string[];
  subject?: string;
  text?: string | null;
  html?: string | null;
  message_id?: string;
  headers?: Record<string, string>;
  auth?: EmailAuth;
  attachments?: { filename: string; content_type: string; size?: number }[];
  size_bytes?: number;
  provider: string;
  provider_id?: string;
}

/** Build an InboundMessage from structured provider fields. Returns null when a required field is missing. */
export function normalizeFields(f: FieldInput): InboundMessage | null {
  const from = parseAddress(f.from);
  const headers: Record<string, string> = {};
  for (const [k, v] of Object.entries(f.headers ?? {})) headers[k.toLowerCase()] = String(v);
  const message_id = normalizeMessageId(f.message_id ?? headers["message-id"]);
  if (!from || !message_id) return null;
  const subject = cleanSubject(f.subject ?? headers.subject);
  const body = f.text ?? (f.html ? htmlToText(f.html) : "");
  const text = stripQuoted(body).slice(0, MAX_TEXT_CHARS);
  const bare = (list: string[]) => list.map((t) => parseAddress(t)?.address).filter((a): a is string => !!a);
  const to_only = bare(f.to);
  const cc = bare(f.cc ?? []);
  const to = [...to_only, ...cc];
  const forwarded_text = forwardedPart(body);
  const in_reply_to = normalizeMessageId(headers["in-reply-to"]);
  const references = parseMessageIds(headers.references);
  const email: NormalizedEmail = { from: from.address, subject, text, message_id };
  if (in_reply_to) email.in_reply_to = in_reply_to;
  if (references.length) email.references = references;
  const code = extractCaseCode({ subject, text, to });
  if (code) email.case_code = code;
  return {
    email,
    from_name: from.name,
    to,
    to_only,
    cc,
    ...(forwarded_text ? { forwarded_text } : {}),
    headers,
    auth: f.auth ?? parseAuthResults(headers["authentication-results"] ? [headers["authentication-results"]] : []),
    size_bytes: f.size_bytes,
    attachments: f.attachments ?? [],
    provider: f.provider,
    provider_id: f.provider_id,
  };
}

/** Build an InboundMessage from a raw RFC 5322 message. */
export function normalizeRaw(raw: string, provider = "raw"): InboundMessage | null {
  const parsed = parseMime(raw);
  const h = parsed.headers;
  return normalizeFields({
    from: h.get("from") ?? "",
    to: parseAddressList(h.all.to?.join(",")),
    cc: parseAddressList(h.all.cc?.join(",")),
    subject: h.get("subject"),
    text: parsed.text ?? null,
    html: parsed.html ?? null,
    message_id: h.get("message-id"),
    headers: firstHeaders(h),
    auth: parseAuthResults(h.all["authentication-results"]),
    attachments: parsed.attachments,
    size_bytes: raw.length,
    provider,
  });
}

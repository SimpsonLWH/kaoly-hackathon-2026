// Small RFC 5322 / MIME reader for inbound mail. Pure functions, no dependencies.
// It reads headers, text/plain and text/html parts, quoted-printable and base64 bodies, RFC 2047 encoded words
// and the common charsets. It keeps attachment metadata only and discards attachment contents.

export interface MimeHeaders {
  /** Lower-case name -> all values in order. */
  all: Record<string, string[]>;
  get(name: string): string | undefined;
}

export interface ParsedMime {
  headers: MimeHeaders;
  text?: string;
  html?: string;
  attachments: { filename: string; content_type: string; size: number }[];
}

const MAX_DEPTH = 8;
const MAX_PARTS = 64;

export function splitHeaderBlock(raw: string): { head: string; body: string } {
  const m = /\r?\n\r?\n/.exec(raw);
  if (!m) return { head: raw, body: "" };
  return { head: raw.slice(0, m.index), body: raw.slice(m.index + m[0].length) };
}

export function parseHeaders(head: string): MimeHeaders {
  const lines: string[] = [];
  for (const line of head.split(/\r?\n/)) {
    if (/^[ \t]/.test(line) && lines.length > 0) lines[lines.length - 1] += ` ${line.trim()}`;
    else if (line.length > 0) lines.push(line);
  }
  const all: Record<string, string[]> = {};
  for (const line of lines) {
    const i = line.indexOf(":");
    if (i <= 0) continue;
    const name = line.slice(0, i).trim().toLowerCase();
    (all[name] ??= []).push(line.slice(i + 1).trim());
  }
  return { all, get: (name) => all[name.toLowerCase()]?.[0] };
}

function decoderFor(charset: string | undefined): TextDecoder {
  const cs = (charset ?? "utf-8").trim().replace(/^"|"$/g, "").toLowerCase();
  try {
    return new TextDecoder(cs === "us-ascii" || cs === "ascii" ? "utf-8" : cs);
  } catch {
    return new TextDecoder("utf-8");
  }
}

function latin1Bytes(s: string): Uint8Array {
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i) & 0xff;
  return out;
}

export function base64Bytes(s: string): Uint8Array {
  const clean = s.replace(/[^A-Za-z0-9+/=]/g, "");
  const bin = atob(clean.length % 4 === 0 ? clean : clean.padEnd(Math.ceil(clean.length / 4) * 4, "="));
  return latin1Bytes(bin);
}

export function quotedPrintableBytes(s: string, header = false): Uint8Array {
  const src = header ? s.replace(/_/g, " ") : s.replace(/=\r?\n/g, "");
  const out: number[] = [];
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (c === "=" && /^[0-9A-Fa-f]{2}$/.test(src.slice(i + 1, i + 3))) {
      out.push(parseInt(src.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      const code = src.charCodeAt(i);
      if (code < 0x80) out.push(code);
      else for (const b of new TextEncoder().encode(c)) out.push(b);
    }
  }
  return new Uint8Array(out);
}

/** Decode RFC 2047 encoded words, e.g. "=?UTF-8?Q?Caf=C3=A9?=". */
export function decodeWords(value: string): string {
  return value
    .replace(/(=\?[^?]+\?[BbQq]\?[^?]*\?=)\s+(?==\?)/g, "$1")
    .replace(/=\?([^?]+)\?([BbQq])\?([^?]*)\?=/g, (_m, cs: string, enc: string, data: string) => {
      const bytes = enc.toUpperCase() === "B" ? base64Bytes(data) : quotedPrintableBytes(data, true);
      return decoderFor(cs.split("*")[0]).decode(bytes);
    });
}

/** Parse "type/sub; a=b; c="d"" into a lower-case type and its parameters. */
export function parseParams(value: string | undefined): { value: string; params: Record<string, string> } {
  if (!value) return { value: "", params: {} };
  const parts = value.match(/(?:[^;"]+|"(?:\\.|[^"\\])*")+/g) ?? [];
  const params: Record<string, string> = {};
  for (const p of parts.slice(1)) {
    const i = p.indexOf("=");
    if (i <= 0) continue;
    params[p.slice(0, i).trim().toLowerCase()] = p.slice(i + 1).trim().replace(/^"|"$/g, "");
  }
  return { value: (parts[0] ?? "").trim().toLowerCase(), params };
}

function decodeBody(body: string, encoding: string | undefined, charset: string | undefined): { text: string; size: number } {
  const enc = (encoding ?? "7bit").toLowerCase();
  let bytes: Uint8Array;
  if (enc === "base64") bytes = base64Bytes(body);
  else if (enc === "quoted-printable") bytes = quotedPrintableBytes(body);
  else if (/[^\x00-\xff]/.test(body)) return { text: body, size: new TextEncoder().encode(body).length };
  else bytes = latin1Bytes(body);
  return { text: decoderFor(charset).decode(bytes), size: bytes.length };
}

/**
 * Parse a raw message. The input is a "binary string": one char per byte (latin1), or plain UTF-8 text.
 * Use `rawToBinaryString` for a Uint8Array.
 */
export function parseMime(raw: string): ParsedMime {
  const { head, body } = splitHeaderBlock(raw);
  const headers = parseHeaders(head);
  const out: ParsedMime = { headers, attachments: [] };
  let parts = 0;

  const walk = (h: MimeHeaders, b: string, depth: number) => {
    if (depth > MAX_DEPTH || ++parts > MAX_PARTS) return;
    const ct = parseParams(h.get("content-type") ?? "text/plain; charset=us-ascii");
    const disp = parseParams(h.get("content-disposition"));
    if (ct.value.startsWith("multipart/")) {
      const boundary = ct.params.boundary;
      if (!boundary) return;
      const sep = `--${boundary}`;
      const chunks = b.split(sep);
      for (const chunk of chunks.slice(1)) {
        if (chunk.startsWith("--")) break;
        const part = chunk.replace(/^\r?\n/, "");
        const split = splitHeaderBlock(part);
        walk(parseHeaders(split.head), split.body.replace(/\r?\n$/, ""), depth + 1);
      }
      return;
    }
    const filename = disp.params.filename ?? ct.params.name;
    const isAttachment = disp.value === "attachment" || (filename !== undefined && !ct.value.startsWith("text/"));
    if (isAttachment || !(ct.value === "text/plain" || ct.value === "text/html")) {
      const size = decodeBody(b, h.get("content-transfer-encoding"), "latin1").size;
      out.attachments.push({ filename: decodeWords(filename ?? "unnamed"), content_type: ct.value || "application/octet-stream", size });
      return;
    }
    const decoded = decodeBody(b, h.get("content-transfer-encoding"), ct.params.charset).text;
    if (ct.value === "text/plain" && out.text === undefined) out.text = decoded;
    if (ct.value === "text/html" && out.html === undefined) out.html = decoded;
  };

  walk(headers, body, 0);
  return out;
}

export function rawToBinaryString(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return s;
}

/** Plain text from HTML. Drops scripts, styles and tags. Keeps line breaks. */
export function htmlToText(html: string): string {
  return html
    .replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, "")
    .replace(/<blockquote[\s\S]*?<\/blockquote>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// Deterministic style analysis. Used at build time (staff) and at runtime (pasted samples, no API key).
export interface StyleStats {
  messages: number;
  avg_sentence_words: number;
  language: "fr" | "en" | "mixed";
  address: "tu" | "vous" | "none";
  greetings: string[];
  signoffs: string[];
  phrases: string[];
}

const GREETINGS = ["bonjour", "bonsoir", "salut", "hello", "hi", "dear", "coucou", "madame, monsieur", "cher", "chère"];
const SIGNOFFS = ["cordialement", "cdt", "bien à vous", "bonne journée", "merci", "a+", "à+", "best", "regards", "thanks", "cheers", "bien cordialement", "belle journée"];

/** Remove addresses, phone numbers and URLs so no contact data leaves this module. */
export function scrub(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[email]")
    .replace(/https?:\/\/\S+/g, "[url]")
    .replace(/(\+33|0)[1-9](?:[ .-]?\d{2}){4}/g, "[phone]")
    .replace(/\b[A-Z]{2}\d{2}(?: ?\w{4}){3,7}\b/g, "[iban]");
}

function top(counter: Map<string, number>, n: number, min = 1): string[] {
  return [...counter.entries()].filter(([, v]) => v >= min).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => k);
}

export function analyse(texts: string[]): StyleStats {
  const g = new Map<string, number>(), s = new Map<string, number>(), p = new Map<string, number>();
  let words = 0, sentences = 0, tu = 0, vous = 0, fr = 0, en = 0;
  for (const raw of texts) {
    const t = raw.trim();
    if (!t) continue;
    const lines = t.split(/\n+/).map((l) => l.trim()).filter(Boolean);
    const first = (lines[0] ?? "").toLowerCase();
    const tail = lines.slice(-3).join(" ").toLowerCase();
    for (const k of GREETINGS) if (first.startsWith(k)) { g.set(k, (g.get(k) ?? 0) + 1); break; }
    for (const k of SIGNOFFS) if (new RegExp(`(^|\\W)${k.replace(/[+]/g, "\\+")}(\\W|$)`).test(tail)) { s.set(k, (s.get(k) ?? 0) + 1); break; }
    const low = t.toLowerCase();
    tu += (low.match(/\b(tu|te|toi|ton|ta|tes|t')\b/g) ?? []).length;
    vous += (low.match(/\b(vous|votre|vos)\b/g) ?? []).length;
    fr += (low.match(/\b(le|la|les|et|est|pour|pas|une|des|merci|bonjour)\b/g) ?? []).length;
    en += (low.match(/\b(the|and|is|for|not|you|thanks|please|hello)\b/g) ?? []).length;
    for (const sent of t.split(/[.!?\n]+/).map((x) => x.trim()).filter((x) => x.split(/\s+/).length >= 2)) {
      sentences++;
      words += sent.split(/\s+/).length;
    }
    const ws = low.replace(/[^\p{L}\s']/gu, " ").split(/\s+/).filter(Boolean);
    for (let i = 0; i + 1 < ws.length; i++) {
      const bg = `${ws[i]} ${ws[i + 1]}`;
      if (ws[i].length > 2 && ws[i + 1].length > 2) p.set(bg, (p.get(bg) ?? 0) + 1);
    }
  }
  return {
    messages: texts.length,
    avg_sentence_words: sentences ? Math.round((words / sentences) * 10) / 10 : 0,
    language: fr > en * 2 ? "fr" : en > fr * 2 ? "en" : "mixed",
    address: tu > vous ? "tu" : vous > 0 ? "vous" : "none",
    greetings: top(g, 3),
    signoffs: top(s, 3),
    phrases: top(p, 5, 2),
  };
}

/** Short human-readable guide built from stats only. */
export function notesFromStats(st: StyleStats): string {
  const len = st.avg_sentence_words <= 8 ? "very short" : st.avg_sentence_words <= 14 ? "short" : "medium-length";
  const parts = [
    `Language: ${st.language === "fr" ? "French" : st.language === "en" ? "English" : "French and English"}.`,
    `Sentences: ${len} (about ${st.avg_sentence_words} words).`,
    `Formality: ${st.address === "tu" ? "informal, uses tu" : st.address === "vous" ? "formal, uses vous" : "neutral"}.`,
    st.greetings.length ? `Greeting: ${st.greetings.join(" / ")}.` : "Greeting: usually none, starts directly.",
    st.signoffs.length ? `Sign-off: ${st.signoffs.join(" / ")}.` : "Sign-off: usually none.",
  ];
  if (st.phrases.length) parts.push(`Typical phrases: ${st.phrases.map((x) => `"${x}"`).join(", ")}.`);
  return parts.join(" ");
}

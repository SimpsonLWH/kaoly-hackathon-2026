// Spoken replies for Tom. Every fact and price comes from the case view that Tom's pipeline built.
// No language model writes these sentences, so nothing can be invented.
import type { CaseView } from "../tom/machine";

export type Lang = "fr" | "en";
export type SpokenAction = "opened" | "status" | "accepted" | "accept_not_ready" | "decline_noted" | "need_more" | "no_speech";

export const AI_LABEL = { fr: "Voix IA : Tom, le bureau des devis", en: "AI voice: Tom, the quote desk" } as const;

function euros(cents: number, lang: Lang): string {
  const n = (cents / 100).toLocaleString(lang === "fr" ? "fr-FR" : "en-GB", { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 });
  return lang === "fr" ? `${n} euros hors taxes` : `${n} euros excluding VAT`;
}

/** Hours as spoken words, so "1,5" is not read as a list of digits. */
function hours(h: number, lang: Lang): string {
  const whole = Math.floor(h);
  const half = h - whole >= 0.5;
  if (lang === "fr") {
    if (!whole) return half ? "une demi-heure" : `${h} heure`;
    const base = whole === 1 ? "une heure" : `${whole} heures`;
    return half ? `${base} et demie` : base;
  }
  if (!whole) return half ? "half an hour" : `${h} hours`;
  if (whole === 1) return half ? "an hour and a half" : "one hour";
  return half ? `${whole} and a half hours` : `${whole} hours`;
}

/** One sentence on the quote lines: travel, labour hours, part. Read from the lines, never guessed. */
function linesSentence(v: CaseView, lang: Lang): string {
  const lines = v.quote.lines;
  if (!lines.length) return "";
  const labour = lines.find((l) => /^Labour/i.test(l.label));
  const part = lines.find((l) => l.source?.file === "stock/catalogue_pieces.csv");
  const partName = part ? part.label.replace(/\s*\([^)]*\)\s*$/, "").trim().toLowerCase() : null;
  const bits: string[] = [];
  if (lang === "fr") {
    bits.push("le déplacement");
    if (labour) bits.push(`${hours(labour.qty, "fr")} de main-d'oeuvre`);
    if (partName) bits.push(`la pièce : ${partName}`);
    return `Il comprend ${bits.join(", ")}.`;
  }
  bits.push("travel");
  if (labour) bits.push(`${hours(labour.qty, "en")} of labour`);
  if (partName) bits.push(`the part: ${partName}`);
  return `It covers ${bits.join(", ")}.`;
}

/** "TOM-SHKEKU" is spoken as "S H K E K U": the prefix adds nothing when heard. */
function spellCode(code: string): string {
  return code.replace(/^[A-Z]+-/, "").split("").join(" ");
}

/** Describe where the case is now, in the visitor's language. */
export function statusText(v: CaseView, lang: Lang): string {
  const code = spellCode(v.meta.case_code);
  const total = euros(v.quote.value_cents, lang);
  const fr = lang === "fr";
  switch (v.quote.state) {
    case "new":
    case "triaging":
      return fr ? `Votre dossier ${code} est en cours d'analyse.` : `Your case ${code} is being checked now.`;
    case "blocked_chasing":
      return v.quote.missing.some((m) => m.field === "machine_type" && !m.answered_at)
        ? fr ? `Dossier ${code}. Quelle machine est en panne ? J'en ai besoin pour faire le devis.` : `Case ${code}. Which machine is down? I need that before I can quote.`
        : fr ? `Dossier ${code}. J'attends la référence exacte de la pièce d'un technicien.` : `Case ${code}. I am waiting for a technician to confirm the exact part.`;
    case "ready_for_review":
      return fr
        ? `Dossier ${code}. Votre devis est prêt : ${total}. ${linesSentence(v, lang)} Une personne de Brevane le vérifie avant l'envoi.`
        : `Case ${code}. Your quote is ready: ${total}. ${linesSentence(v, lang)} A person at Brevane checks it before it goes out.`;
    case "approved":
      return fr ? `Dossier ${code}. Le devis de ${total} est validé. Il part dans un instant.` : `Case ${code}. The quote for ${total} is approved. It goes out in a moment.`;
    case "sent":
      return fr
        ? `Dossier ${code}. Votre devis de ${total} est envoyé. Dites "j'accepte" pour le valider.`
        : `Case ${code}. Your quote for ${total} is sent. Say "I accept" to accept it.`;
    case "accepted":
    case "booked":
      return fr ? `Dossier ${code}. Devis accepté. Le planning prépare l'intervention. C'est une démo, rien n'est réservé pour de vrai.` : `Case ${code}. Quote accepted. Dispatch is preparing the visit. This is a demo, nothing is booked for real.`;
    case "rejected":
      return fr ? `Dossier ${code}. Le devis n'a pas été validé. Une personne de Brevane vous recontacte.` : `Case ${code}. The quote was not approved. A person at Brevane will get back to you.`;
  }
}

export function replyText(action: SpokenAction, v: CaseView | null, lang: Lang): string {
  const fr = lang === "fr";
  switch (action) {
    case "no_speech":
      return fr ? "Je n'ai rien entendu. Maintenez le bouton et parlez." : "I did not hear anything. Hold the button and speak.";
    case "need_more":
      return fr
        ? "Bonjour, je suis Tom, l'assistant IA des devis de Brevane. Dites-moi quelle machine est en panne."
        : "Hello, I am Tom, Brevane's AI quote desk. Tell me which machine has broken down.";
    case "opened":
      return (fr ? "Je suis Tom, l'assistant IA des devis. " : "I am Tom, the AI quote desk. ") + (v ? statusText(v, lang) : "");
    case "accepted":
      return v ? statusText(v, lang) : "";
    case "accept_not_ready":
      return (fr ? "Le devis n'est pas encore envoyé, je ne peux pas l'accepter maintenant. " : "The quote is not sent yet, so I cannot accept it now. ") + (v ? statusText(v, lang) : "");
    case "decline_noted":
      return fr
        ? "C'est noté. Je ne peux pas annuler par la voix. Répondez au mail du devis et une personne s'en occupe."
        : "Noted. I cannot cancel by voice. Reply to the quote email and a person will handle it.";
    case "status":
      return v ? statusText(v, lang) : replyText("need_more", null, lang);
  }
}

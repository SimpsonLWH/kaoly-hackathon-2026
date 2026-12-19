// Spoken replies for Tom. Every fact and price comes from the case view that Tom's pipeline built.
// No language model writes these sentences, so nothing can be invented.
import type { CaseView } from "../tom/machine";
import type { Card } from "./card";

export type Lang = "fr" | "en";
export type SpokenAction = "opened" | "status" | "accepted" | "accept_not_ready" | "decline_noted" | "need_more" | "no_speech";

export const AI_LABEL = { fr: "Voix IA.", en: "AI voices." } as const;

/** Whole euros, digits, for speech: "313 euros excluding VAT". The exact price is on the card. */
function euros(cents: number, lang: Lang): string {
  const n = Math.round(cents / 100).toLocaleString(lang === "fr" ? "fr-FR" : "en-GB");
  return lang === "fr" ? `${n} euros hors taxes` : `${n} euros excluding VAT`;
}

const STATE: Record<string, Record<Lang, string>> = {
  new: { en: "Being checked", fr: "En cours d'analyse" },
  triaging: { en: "Being checked", fr: "En cours d'analyse" },
  blocked_chasing: { en: "Waiting for information", fr: "En attente d'information" },
  ready_for_review: { en: "Waiting for your approval", fr: "En attente de votre validation" },
  approved: { en: "Approved", fr: "Validé" },
  sent: { en: "Sent to the customer", fr: "Envoyé au client" },
  accepted: { en: "Accepted", fr: "Accepté" },
  booked: { en: "Visit being booked", fr: "Intervention en préparation" },
  rejected: { en: "Not approved", fr: "Non validé" },
};

/** The quote on screen: exact total, its lines and a link to the case. */
export function quoteCard(v: CaseView, lang: Lang): Card {
  const fr = lang === "fr";
  const money = (c: number) =>
    new Intl.NumberFormat(fr ? "fr-FR" : "en-GB", { style: "currency", currency: "EUR", maximumFractionDigits: c % 100 ? 2 : 0 }).format(c / 100);
  const place = v.meta.branch === "lyon" ? "Lyon" : "Paris";
  return {
    title: v.quote.lines.length
      ? `${fr ? "Devis de réparation" : "Repair quote"} · ${money(v.quote.value_cents)} ${fr ? "HT" : "excl. VAT"}`
      : fr ? "Dossier de réparation" : "Repair case",
    rows: v.quote.lines.slice(0, 3).map((l) => ({
      label: l.label.replace(/\s*\([^)]*\)\s*$/, "").replace(/,\s*[\d.,]+\s*h\b.*$/, "").trim(),
      amount: money(Math.round(l.qty * l.unit_cents)),
    })),
    note: `${place} · ${STATE[v.quote.state]?.[lang] ?? v.quote.state}`,
    action: { label: fr ? "Ouvrir le dossier" : "Open the case", target: "quote", id: v.case.id },
  };
}

/** Where the case is now, spoken: two short sentences at most, no case code, no lists. */
export function statusText(v: CaseView, lang: Lang): string {
  const total = euros(v.quote.value_cents, lang);
  const fr = lang === "fr";
  switch (v.quote.state) {
    case "new":
    case "triaging":
      return fr ? "Je vérifie votre dossier. Je vous dis dès que le devis est prêt." : "I'm checking your case now. I'll tell you when the quote is ready.";
    case "blocked_chasing":
      return v.quote.missing.some((m) => m.field === "machine_type" && !m.answered_at)
        ? fr ? "Quelle machine est en panne ? J'en ai besoin pour faire le devis." : "Which machine is down? I need that before I can quote."
        : fr ? "J'attends qu'un technicien confirme la pièce. Je vous préviens dès que c'est fait." : "I'm waiting for a technician to confirm the part. I'll let you know when it's in.";
    case "ready_for_review":
      return fr
        ? `Votre devis est prêt : ${total}. Il est à l'écran pour validation, je l'ouvre ?`
        : `Your quote is ready: ${total}. It's on your screen for approval, want me to open it?`;
    case "approved":
      return fr ? `Le devis de ${total} est validé. Il part dans un instant.` : `The quote for ${total} is approved. It goes out in a moment.`;
    case "sent":
      return fr ? `Votre devis de ${total} est envoyé. Dites "j'accepte" pour le valider.` : `Your quote for ${total} is sent. Say "I accept" to accept it.`;
    case "accepted":
    case "booked":
      return fr ? "Devis accepté. Le planning prépare l'intervention." : "Quote accepted. Dispatch is preparing the visit.";
    case "rejected":
      return fr ? "Le devis n'a pas été validé. Une personne de Brevane vous recontacte." : "The quote was not approved. A person at Brevane will get back to you.";
  }
}

export function replyText(action: SpokenAction, v: CaseView | null, lang: Lang): string {
  const fr = lang === "fr";
  switch (action) {
    case "no_speech":
      return fr ? "Je n'ai rien entendu. Maintenez le bouton et parlez." : "I did not hear anything. Hold the button and speak.";
    case "need_more":
      return fr
        ? "Ici Tom. Quelle machine est en panne ?"
        : "Tom here. Which machine has broken down?";
    case "opened":
      return v ? statusText(v, lang) : fr ? "Ici Tom. J'ouvre votre dossier." : "Tom here. I'm opening your case.";
    case "accepted":
      return v ? statusText(v, lang) : "";
    case "accept_not_ready":
      return fr ? "Le devis n'est pas encore envoyé, je ne peux pas l'accepter maintenant. Une personne doit d'abord le valider." : "The quote is not sent yet, so I can't accept it now. A person has to approve it first.";
    case "decline_noted":
      return fr
        ? "C'est noté, mais je ne peux pas annuler par la voix. Répondez au mail du devis et une personne s'en occupe."
        : "Noted, but I can't cancel by voice. Reply to the quote email and a person will handle it.";
    case "status":
      return v ? statusText(v, lang) : replyText("need_more", null, lang);
  }
}

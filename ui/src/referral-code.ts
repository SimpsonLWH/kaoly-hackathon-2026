// A friend's invite link is <site>/join?ref=<code> (convex/lib/referralRules.ts, linkFor). The page keeps only that code, only from that
// link, until the person has signed in and Pemblo has said where they came from (referrals.claimSource, step-9/invites-referrals.md 26.10).
// Nothing else about the visit is kept. The server checks the code; this only keeps its shape.

const KEY = "pemblo-referral-code";
const LENGTH = 12;
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

export const looksLikeReferralCode = (code: string): boolean =>
  code.length === LENGTH && [...code].every((c) => ALPHABET.includes(c));

/** Keeps the code when this page is an invite link, and takes the address back to the plain page. */
export function captureReferralCode(
  location: Pick<Location, "pathname" | "search">,
  history: Pick<History, "replaceState">,
  store: Pick<Storage, "setItem"> | null = safeStore(),
) {
  if (location.pathname !== "/join") return;
  const code = new URLSearchParams(location.search).get("ref")?.toLowerCase() ?? "";
  history.replaceState(null, "", "/");
  if (!looksLikeReferralCode(code)) return;
  try {
    store?.setItem(KEY, code);
  } catch {
    // Private windows can refuse storage; the person then counts as arriving directly.
  }
}

function safeStore(): Storage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

/** The kept code, if any. */
export function keptReferralCode(store: Pick<Storage, "getItem"> | null = safeStore()): string | undefined {
  try {
    const code = store?.getItem(KEY) ?? "";
    return looksLikeReferralCode(code) ? code : undefined;
  } catch {
    return undefined;
  }
}

/** Forgets the code once Pemblo has the answer. */
export function forgetReferralCode(store: Pick<Storage, "removeItem"> | null = safeStore()) {
  try {
    store?.removeItem(KEY);
  } catch {
    // Nothing to forget.
  }
}

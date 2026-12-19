import { CONVEX_URL } from "./data/backend";
import { siteUrl } from "./picture";

// Guest document chat (convex/guestDocChat.ts, docs/specs/step-3-email-calendar.md 12.8): the link the owner shares and the guest page's one call.

/** The guest page's address. The secret rides after the "#", which a browser never sends to any server, so it is in no log. */
export const GUEST_PATH = "/shared-doc";

export const guestLink = (origin: string, secret: string): string => `${origin}${GUEST_PATH}#${secret}`;

/** The secret in the address a guest opened: the part after "#", only when it looks like one. */
export function secretFromHash(hash: string): string | null {
  const secret = hash.replace(/^#/, "").trim();
  return /^[A-Za-z0-9_-]{16,200}$/.test(secret) ? secret : null;
}

/** The Google Doc id in a pasted link (or a bare id). Null when it is neither. */
export function docIdFrom(text: string): string | null {
  const value = text.trim();
  const link = /^https:\/\/docs\.google\.com\/document\/(?:u\/\d+\/)?d\/([A-Za-z0-9_-]{10,200})(?:[/?#].*)?$/.exec(
    value,
  );
  if (link?.[1]) return link[1];
  return /^[A-Za-z0-9_-]{10,200}$/.test(value) ? value : null;
}

export const GUEST_UNAVAILABLE = "This link isn't available.";

/** One question over the public route. Every refusal about the link reads the same; nothing says which links exist. */
export async function askGuest(
  secret: string,
  question: string,
  fetcher: typeof fetch = fetch,
  cloud: string | undefined = CONVEX_URL,
): Promise<{ ok: true; text: string } | { ok: false; message: string }> {
  if (!cloud) return { ok: false, message: GUEST_UNAVAILABLE };
  try {
    const res = await fetcher(`${siteUrl(cloud)}/guest/doc-chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret, question }),
    });
    const body = (await res.json().catch(() => null)) as { text?: unknown; message?: unknown } | null;
    if (res.ok && typeof body?.text === "string") return { ok: true, text: body.text };
    return { ok: false, message: typeof body?.message === "string" ? body.message : GUEST_UNAVAILABLE };
  } catch {
    return { ok: false, message: "That didn't go through. Try again." };
  }
}

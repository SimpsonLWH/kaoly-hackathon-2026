// Settings → Connected accounts, the Google part: one card per connected Google account, read from
// convex/connections.ts (connections.list). A card has a switch for Gmail, Calendar, Drive and Contacts; Disconnect removes
// the whole account, turning a product off pauses it here without touching Google. See
// docs/specs/step-1-assistant.md, section 6.

export type Product = "gmail" | "calendar" | "drive" | "contacts";

/** One account, as connections.list returns it. */
export interface GoogleAccount {
  _id: string;
  /** Which service the account is with. Unset or "google" is Google; connections.list returns Slack and Microsoft accounts too. */
  provider?: "google" | "microsoft" | "slack";
  accountEmail: string;
  status: "active" | "needs_reconnect" | "revoking" | "revoked";
  products: Product[];
  missing: Product[];
  /** The account works, but its grant lacks a permission every consent now asks for. */
  morePermission?: boolean;
  paused: Product[];
  /** The owner's own label for the account. Absent until they choose. */
  area?: "work" | "personal";
  revoke: "pending" | "unconfirmed" | "done" | null;
  message: string | null;
}

export const PRODUCT_NAME: Record<Product, string> = {
  gmail: "Gmail",
  calendar: "Calendar",
  drive: "Drive",
  contacts: "Contacts",
};
// A card has one row for each, in this order.
export const PRODUCTS: readonly Product[] = ["gmail", "calendar", "drive", "contacts"];

export interface ProductRow {
  product: Product;
  /** The switch: Google gave Split this product and it isn't paused. */
  on: boolean;
}

export interface AccountRow {
  id: string;
  email: string;
  // A line under the email only when something is off: disconnecting, or Google stopped letting Split in.
  status: string | null;
  // A sentence the owner must read, e.g. to remove Split in their Google account.
  notice: string | null;
  products: ProductRow[];
  // Switching a product on or off: only while the account is working.
  canSwitch: boolean;
  canReconnect: boolean;
  // A working account that needs to be asked for one more permission (a reconnect that adds it to what Google already gave).
  needsMorePermission: boolean;
  // The product the "one more permission" ask goes through: one the account already has, so asking never adds a product the owner left off.
  morePermissionVia: Product;
  canDisconnect: boolean;
  // Split couldn't confirm the disconnect at Google: the owner can say they removed Split there themselves.
  canConfirmRemoved: boolean;
}

/** The line on a working account that needs one more permission. */
export const MORE_PERMISSION = "Pemblo needs one more permission.";

export function accountRow(a: GoogleAccount): AccountRow {
  const leaving = a.status === "revoking" || a.revoke !== null;
  let status: string | null = null;
  if (leaving) status = "Disconnecting…";
  else if (a.status === "needs_reconnect") status = "Google stopped letting Pemblo in. Reconnect to carry on.";
  else if (a.morePermission) status = MORE_PERMISSION;
  return {
    id: a._id,
    email: a.accountEmail,
    status,
    notice: a.message,
    products: PRODUCTS.map((product) => ({ product, on: a.products.includes(product) && !a.paused.includes(product) })),
    canSwitch: !leaving && a.status === "active",
    canReconnect: !leaving && a.status === "needs_reconnect",
    morePermissionVia: a.products.includes("gmail") ? "gmail" : (a.products[0] ?? "gmail"),
    needsMorePermission: !leaving && a.status === "active" && a.morePermission === true,
    canDisconnect: !leaving,
    canConfirmRemoved: a.revoke === "unconfirmed",
  };
}

/** What the Disconnect confirmation says: the whole account goes. */
export function disconnectWarning(email: string): string {
  return `This disconnects ${email}. Pemblo will no longer be able to use anything from it.`;
}

/** What finishing a consent reports (convex/connections.ts, finishConnect). */
export interface Finished {
  connectionId: string;
  /** Which service was connected. Unset: Google. */
  provider?: "google" | "microsoft" | "slack";
  sameAccount: boolean;
  /** The one product asked for; null for the up-front consent that asked for every product. */
  product: Product | null;
  /** Everything asked for was granted. */
  granted: boolean;
  /** What the account has now, and what was asked for but not granted. */
  products: Product[];
  missing: Product[];
  /** The extra permissions were asked for and Google didn't give them. */
  extrasMissing?: boolean;
}

/** The line shown once a consent has finished. */
export function finishedLine(done: Finished): string {
  if (done.provider === "slack") {
    return done.sameAccount
      ? "Slack is connected."
      : "That was a different Slack account, so Pemblo added it. The one you were reconnecting still needs reconnecting.";
  }
  const name = done.product ? PRODUCT_NAME[done.product] : "Your Google account";
  if (!done.sameAccount) {
    return "That was a different Google account, so Pemblo added it. The account you were reconnecting still needs reconnecting.";
  }
  if (!done.granted && done.product)
    return `Google didn't give Pemblo access to ${name}. Connect it again and allow ${name}.`;
  if (!done.granted) {
    const left = done.missing.map((p) => PRODUCT_NAME[p]).join(", ");
    return `Connected, but Google didn't give Pemblo access to ${left}. Switch it on to allow it.`;
  }
  if (done.extrasMissing)
    return `${name} is connected, but Google didn't give Pemblo the extra permission. You can allow it later.`;
  return `${name} is connected.`;
}

/** What the sign-in screen says when Google's answer came back after the sign-in lapsed; it waits for it. */
export const SIGN_IN_TO_FINISH = "Sign in to finish connecting your Google account.";

/** What Google sent back after a consent, from the address fragment the callback route writes. */
export type ConsentReturn =
  | {
      state: string;
      code: string /** An org admin's read of their Workspace's people, finished apart from a connection. */;
      purpose?: "directory";
    }
  | { error: string }
  | null;

export function readConsentReturn(hash: string): ConsentReturn {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const state = params.get("state");
  const code = params.get("code");
  const error = params.get("error");
  if (error) return { error };
  if (state && code)
    return params.get("purpose") === "directory" ? { state, code, purpose: "directory" } : { state, code };
  return null;
}

/** The owner's words for a consent Google didn't finish. */
export function consentProblem(error: string): string {
  if (error === "access_denied") return "You didn't allow access, so nothing was connected.";
  if (error === "admin_policy_enforced")
    return "Your organisation's Google settings don't allow Pemblo to connect. Ask your admin to allow it.";
  return "Google didn't finish connecting your account. Try again.";
}

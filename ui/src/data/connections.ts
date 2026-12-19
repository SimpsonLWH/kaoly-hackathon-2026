import { useQuery } from "../backend/react";
import type { Id } from "../backend/data-model";
import type { Finished, GoogleAccount, Product } from "../google-connections-model";
import { api, convexClient } from "./backend";

// Gmail and Calendar connections (convex/connections.ts): the live list, and the calls Settings makes.

/** The owner's Google accounts, live. Undefined while loading. */
export function useGoogleAccounts(): GoogleAccount[] | undefined {
  const all = useQuery(api.connections.list, {}) as GoogleAccount[] | undefined;
  return all?.filter((a) => (a.provider ?? "google") === "google");
}

export interface MailHealth {
  state: "working" | "behind" | "needs_reconnecting";
  lastPollAt: number | null;
  staleJobs: number;
  exhaustedJobs: number;
}

/** How the owner's mail reading is going, live. Null when no Google account is connected; undefined while loading. */
export function useMailHealth(): MailHealth | null | undefined {
  return useQuery(api.mailHealth.mine, {}) as MailHealth | null | undefined;
}

/** The owner's Slack workspaces, live. Skipped (no request) until the Slack switch is on. Undefined while loading. */
export function useSlackAccounts(on: boolean): GoogleAccount[] | undefined {
  const all = useQuery(api.connections.list, on ? {} : "skip") as GoogleAccount[] | undefined;
  return all?.filter((a) => a.provider === "slack");
}

/** Disconnects of consents that never became an account, which Google never confirmed. Undefined while loading. */
export function useUnconfirmedCleanups(): { _id: string; accountEmail: string; message: string }[] | undefined {
  return useQuery(api.connections.unconfirmedCleanups, {}) as
    | { _id: string; accountEmail: string; message: string }[]
    | undefined;
}

export interface ConnectionCalls {
  /** Google's consent page. With no product it is the one up-front consent for Gmail, Calendar, Drive and Contacts; with a product
   * it asks for that one alone (switching it on later). `reconnect` names the account it should come back as. */
  start(product?: Product, reconnect?: string): Promise<string>;
  /** Slack's consent page (read-only, channels the person is in). */
  startSlack(reconnect?: string): Promise<string>;
  finish(state: string, code: string): Promise<Finished>;
  setPaused(connectionId: string, product: Product, paused: boolean): Promise<void>;
  /** Labels an account Work or Personal (convex/areas.ts). */
  setArea(connectionId: string, area: "work" | "personal"): Promise<void>;
  disconnect(connectionId: string): Promise<void>;
  /** The owner removed Split in their Google account, for a disconnect Split couldn't confirm. */
  confirmRemoved(connectionId: string): Promise<void>;
  /** The same, for a disconnect of a consent that never became an account. */
  confirmCleanup(revokeId: string): Promise<void>;
}

// Ids come from connections.list as strings; the backend checks each one.
const id = (value: string) => value as Id<"connections">;

export const connectionCalls: ConnectionCalls = {
  async start(product, reconnect) {
    // The app's own origin: Google's answer comes back here only if it is a listed preview (convex/lib/signInReturn.ts).
    const { url } = await convexClient().action(api.connections.startConnect, {
      product,
      reconnect: reconnect ? id(reconnect) : undefined,
      returnTo: window.location.origin,
    });
    return url;
  },
  async startSlack(reconnect) {
    const { url } = await convexClient().action(api.connections.startConnect, {
      provider: "slack",
      reconnect: reconnect ? id(reconnect) : undefined,
      returnTo: window.location.origin,
    });
    return url;
  },
  async finish(state, code) {
    return convexClient().action(api.connections.finishConnect, { state, code });
  },
  async setArea(connectionId, area) {
    await convexClient().mutation(api.areas.set, { kind: "account", id: connectionId, area });
  },
  async setPaused(connectionId, product, paused) {
    await convexClient().mutation(api.connections.setPaused, { connectionId: id(connectionId), product, paused });
  },
  async disconnect(connectionId) {
    await convexClient().mutation(api.connections.disconnect, { connectionId: id(connectionId) });
  },
  async confirmCleanup(revokeId) {
    await convexClient().mutation(api.connections.confirmCleanupRemoved, {
      revokeId: revokeId as Id<"pendingRevokes">,
    });
  },
  async confirmRemoved(connectionId) {
    await convexClient().mutation(api.connections.confirmRemoved, { connectionId: id(connectionId) });
  },
};

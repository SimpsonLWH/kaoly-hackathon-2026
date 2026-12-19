// The one place the app asks "sign in" and "sign out". There is no sign-in behind this app: it opens
// straight into the main screens, and both calls only clear what this browser kept. The sign-in screen
// itself is still reachable, at /sign-in, so its UI is kept.

import { useMemo } from "react";
import { clearSessionCaches } from "./data/session-caches";
import { clearDrafts } from "./drafts";
import { go } from "./router";

export type AuthActions = {
  signIn: (provider: string, params?: Record<string, string>) => Promise<unknown>;
  signOut: () => Promise<unknown>;
  /** Drops a session that already ended on the server. Unlike signOut it keeps the unsent drafts, so the same person finds them after signing in again. */
  endSession: () => Promise<unknown>;
};

/** A path on this app's own origin, or "/" for anything else. */
export function ownPath(value: unknown, origin = location.origin): string {
  if (typeof value !== "string") return "/";
  try {
    const url = new URL(value, origin);
    return url.origin === origin ? `${url.pathname}${url.search}${url.hash}` : "/";
  } catch {
    return "/";
  }
}

const ACTIONS: AuthActions = {
  // Signing in lands where signing in would land: the main screens.
  signIn: async () => {
    go({ name: "home" });
  },
  signOut: async () => {
    clearDrafts();
    clearSessionCaches();
    go({ name: "sign-in" });
  },
  endSession: async () => {
    clearSessionCaches();
    go({ name: "sign-in" });
  },
};

export function useAuthActions(): AuthActions {
  return useMemo(() => ACTIONS, []);
}

/** Whether the person is signed in. This app always is, so the main screens draw at once. */
export function useAuthState(): { isLoading: boolean; isAuthenticated: boolean } {
  return SIGNED_IN;
}

const SIGNED_IN = { isLoading: false, isAuthenticated: true };

/** The access token the code that sends its own requests would use. There is none. */
export const useAccessToken = (): string | null => null;

import { ConvexProvider as ConvexAuthProvider } from "../backend/react";
import { getFunctionName } from "../backend/server";
import { fakeConvex } from "../data/fake-convex";
import { DialogHost } from "../dialogs";
import { switchOnHere } from "../features";
import { Settings } from "../settings";
import { applyTheme } from "../team-settings-model";
import "../settings-modal.css";

// ?mock=privacy&state=fresh|answered|cleared (&theme=light|dark): the Privacy page with its choices and Clear my data over a stand-in for the
// backend, so the real screens can be looked at with no sign-in.

const NOW = Date.now();

export function PrivacyMock({ params }: { params: URLSearchParams }) {
  const theme = params.get("theme");
  if (theme === "light" || theme === "dark") applyTheme(theme);
  const state = params.get("state") ?? "fresh";
  for (const f of ["account-export", "consent-choices", "clear-data"] as const) switchOnHere(f);
  const agreed = { granted: true, version: "2026-11-03", at: NOW - 6 * 864e5 };
  let answers: Record<string, { granted: boolean; version: string; at: number }> = {
    terms: agreed,
    privacy: agreed,
    ...(state === "fresh"
      ? {}
      : { cookies_analytics: { ...agreed, at: NOW - 864e5 }, ai_training: { ...agreed, granted: false } }),
  };
  const fake = fakeConvex({
    "consent:mine": () => ({
      enabled: true,
      current: { terms: "2026-11-03", privacy: "2026-11-03" },
      pending: [],
      answers,
    }),
    "consentStatements:statements": () => ({
      statements: [
        {
          id: "a",
          area: "training",
          claim: "The models that read and write for you are hosted by the providers named below.",
        },
        { id: "b", area: "hosting", claim: "Your data is stored with Convex in the EU (Dublin)." },
      ],
      processors: [
        { name: "Convex", receives: "everything we store for you: messages, memory, settings", region: "EU (Dublin)" },
        { name: "Vercel", receives: "the web app's files; it does not store your data", region: "not recorded" },
      ],
    }),
    "accountExport:status": () => null,
    "accountClear:status": () =>
      state === "cleared"
        ? { state: "done", finishedAt: NOW - 2 * 3600e3, erasedRows: 1240, gaveUp: 0 }
        : { state: "none" },
  });
  // The sign-in provider (the Clear my data page signs out) talks to the client; here it has nothing to talk to.
  Object.assign(fake.client, { setAuth() {}, clearAuth() {}, address: "mock", action: async () => undefined });
  (fake.client as unknown as { mutation: unknown }).mutation = async (ref: never, args: Record<string, unknown>) => {
    if (getFunctionName(ref) === "consent:record")
      answers = {
        ...answers,
        [String(args.kind)]: { granted: args.granted === true, version: String(args.version), at: Date.now() },
      };
    fake.update();
    return { changed: true };
  };
  return (
    <ConvexAuthProvider client={fake.client} storage={undefined}>
      <DialogHost />
      <Settings section="privacy" />
    </ConvexAuthProvider>
  );
}

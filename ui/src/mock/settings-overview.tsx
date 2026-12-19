import { ConvexProvider as ConvexAuthProvider } from "../backend/react";
import { serveMockCalls } from "../api";
import { fakeConvex } from "../data/fake-convex";
import { DialogHost } from "../dialogs";
import { switchOnHere } from "../features";
import { RailBadgesProvider } from "../rail-badges";
import { Settings } from "../settings";
import { Rail } from "../shell";
import { applyTheme } from "../team-settings-model";
import { TeamsContext, type TeamsNow } from "../teams-context";
import type { Settings as SettingsDoc } from "../types";
import { serveContent } from "./content-pages";

// ?mock=settings (&theme=light|dark): the Settings page of cards over a stand-in for the old server, so the real screen can be looked at
// with no sign-in. Saves are kept in the page, nothing leaves it.

let doc = {
  general: { timeZone: "Europe/London", language: "auto", showTeamTab: true },
  permissions: { oneToOne: "balanced", group: "creator" },
} as unknown as SettingsDoc;

export function SettingsOverviewMock({ params }: { params: URLSearchParams }) {
  const theme = params.get("theme");
  if (theme === "light" || theme === "dark") applyTheme(theme);
  for (const f of [
    "delete-account",
    "profile",
    "scheduling",
    "credentials",
    "billing",
    "can-do",
    "google-connections",
    "email-settings",
    "notification-settings",
  ] as const)
    switchOnHere(f);
  serveMockCalls(async (method, path, body) => {
    if (path === "/v1/assistant/settings") {
      if (method === "PATCH") {
        const patch = body as Record<string, Record<string, unknown>>;
        doc = {
          ...doc,
          ...Object.fromEntries(
            Object.entries(patch).map(([k, v]) => [
              k,
              { ...((doc as unknown as Record<string, object>)[k] ?? {}), ...v },
            ]),
          ),
        } as SettingsDoc;
      }
      return doc;
    }
    return serveContent(method, path, body);
  });
  const fake = fakeConvex({
    "approvalDefaults:get": () => ({
      ownThreads: "auto",
      createdThreads: "auto",
      trustedContactsOnly: "auto",
      someoneNotTrusted: "balanced",
    }),
    "notificationSettings:get": () => ({
      brief: { time: "07:30", days: [1, 2, 3, 4, 5] },
      briefContents: ["calendar", "email"],
      importantKinds: [],
      checkIns: { enabled: true, cadence: "weekly", topics: [] },
      quiet: null,
      email: true,
      costAlerts: true,
      autowork: { mailReplies: true, meetingPrep: true, routineResults: true, followupDrafts: true },
      alerts: {
        threshold: "important",
        channels: { watch: ["app"], important: ["app"], urgent: ["app"] },
        emailFallback: true,
      },
      undo: null,
    }),
    "emailSettings:get": () => ({
      showDrafts: true,
      signNew: true,
      signReplies: false,
      signOff: "",
      copiedAs: "agent",
      signatureStyle: "plain",
    }),
  });
  Object.assign(fake.client, { setAuth() {}, clearAuth() {}, address: "mock", action: async () => undefined });
  return (
    <ConvexAuthProvider client={fake.client} storage={undefined}>
      <TeamsContext.Provider
        value={
          params.get("team") === "0"
            ? null
            : ({ teams: [{ id: "t1", name: "Northwind" }], invites: [], reviews: [] } as unknown as TeamsNow)
        }
      >
        <RailBadgesProvider>
          <div className="frame">
            <Rail />
            <div className="stage">
              <DialogHost />
              <Settings />
            </div>
          </div>
        </RailBadgesProvider>
      </TeamsContext.Provider>
    </ConvexAuthProvider>
  );
}

import { useConvexConnectionState } from "./backend/react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { lazy, Suspense, useEffect } from "react";
import { useAuthState } from "./auth-actions";
import { ConnectMac, keepConnectRequest } from "./connect";
import { ConnectReturn } from "./connect-return";
import { ContactsFlag } from "./contacts-flag";
import { forgetScreen, screenViewed } from "./data/analytics";
import { useMe } from "./data/hooks";
import { usePresenceBeat } from "./data/presence";
import { useSaveTimeZone } from "./data/timezone";
import { DialogHost } from "./dialogs";
import { DocSharingFlag } from "./doc-sharing-flag";
import { claimDrafts } from "./drafts";
import { enabled } from "./features";
import { FeedbackHost } from "./feedback-dialog";
import { InviteOnlyGate } from "./invite-only";
import { SlowLoad } from "./load-trouble";
import { NotFound } from "./not-found";
import { PageBoundary } from "./page-boundary";
import { SignIn } from "./pages";
import { RailBadgesProvider } from "./rail-badges";
import { type Route, useRoute } from "./router";
import { Rail } from "./shell";
import { clearProblem, forgetAll, markSignedIn, useStore } from "./store";
import { TeamArea } from "./team-frame";
import { TeamsProvider } from "./teams-context";
import { TermsGate } from "./terms-gate";
import { Threads } from "./threads";
import { AgentLogo } from "./ui";

// The content screens (library, docs, decks, recordings, people) load when first opened.
const ContentPage = lazy(() => import("./content-page").then((m) => ({ default: m.ContentPage })));
// Screens that are hidden today (features.ts) load only when shown, so the live app doesn't carry them.
const Settings = lazy(() => import("./settings").then((m) => ({ default: m.Settings })));
const GoogleConnectionsPage = lazy(() =>
  import("./google-connections-page").then((m) => ({ default: m.GoogleConnectionsPage })),
);
const ToolPermissionsPage = lazy(() =>
  import("./tool-permissions-page").then((m) => ({ default: m.ToolPermissionsPage })),
);
const InboxPage = lazy(() => import("./inbox-page").then((m) => ({ default: m.InboxPage })));
const Wiki = lazy(() => import("./wiki").then((m) => ({ default: m.Wiki })));
const ForYou = lazy(() => import("./foryou").then((m) => ({ default: m.ForYou })));
const BriefingPage = lazy(() => import("./foryou").then((m) => ({ default: m.BriefingPage })));
const Powers = lazy(() => import("./powers").then((m) => ({ default: m.Powers })));
const RoutineToolsPage = lazy(() => import("./routine-tools-page").then((m) => ({ default: m.RoutineToolsPage })));
const RoutineHelp = lazy(() => import("./routine-help").then((m) => ({ default: m.RoutineHelp })));
const RoutineAdvanced = lazy(() => import("./routine-advanced").then((m) => ({ default: m.RoutineAdvanced })));
const RoutineDetail = lazy(() => import("./routine-page").then((m) => ({ default: m.RoutineDetail })));
const Palette = lazy(() => import("./palette").then((m) => ({ default: m.Palette })));
const PresenceOverlay = lazy(() => import("./presence-overlay").then((m) => ({ default: m.PresenceOverlay })));
const SetupGate = lazy(() => import("./onboarding/short-flow").then((m) => ({ default: m.SetupGate })));

export function App() {
  if (enabled("mac-sign-in")) keepConnectRequest();
  // Convex Auth keeps the session and refreshes its token; this only reads where it stands.
  const { isLoading, isAuthenticated } = useAuthState();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      forgetAll();
      forgetScreen();
    }
  }, [isLoading, isAuthenticated]);

  // reducedMotion="user": with Reduce Motion on, movement turns into fades.
  return (
    <MotionConfig reducedMotion="user">
      {!isLoading && <ConnectReturn signedIn={isAuthenticated} />}
      {isLoading ? (
        <Splash />
      ) : !isAuthenticated ? (
        <SignIn />
      ) : (
        // The invite-only refusal can come from any signed-in call, so it is caught around everything signed in.
        <InviteOnlyGate>
          <TermsGate>
            {enabled("onboarding") ? (
              <Suspense fallback={<Splash />}>
                <SetupGate>
                  <SignedIn />
                </SetupGate>
              </Suspense>
            ) : (
              <SignedIn />
            )}
          </TermsGate>
        </InviteOnlyGate>
      )}
    </MotionConfig>
  );
}

/** The logo while the session is checked; if the first connection doesn't come up, a calm line instead. */
function Splash() {
  return (
    <SlowLoad>
      <main className="splash">
        <AgentLogo size={44} />
      </main>
    </SlowLoad>
  );
}

function SignedIn() {
  const route = useRoute();
  // Who you are, from users.me: the greeting, the account menu and your messages use it.
  const me = useMe();
  useEffect(() => {
    if (me) {
      // Before the page draws any box: a draft left by someone else on this browser is dropped, this person's is kept.
      claimDrafts(me.myEmail ?? me.myName ?? "me");
      markSignedIn(me);
    }
  }, [me]);
  // The owner's zone, from this browser, for "tomorrow" in their Gmail and Calendar reads. Nothing on screen.
  useSaveTimeZone();
  // A page opened (analytics, 26.5): the screen's fixed word only, never an address or a title.
  const page = route.name;
  useEffect(() => screenViewed(route), [page]);
  // Tells the backend you are here (routines that run more often while you are around read it). Nothing on screen.
  usePresenceBeat(enabled("presence-heartbeat"), undefined, route.name === "job" ? route.id : undefined);
  const problem = useStore((s) => s.problem);
  const loaded = useStore((s) => s.dashboard !== null);
  const connection = useConvexConnectionState();
  // Convex reconnects on its own; while it does, what's on screen stays and a small line says so.
  const reconnecting = connection.hasEverConnected && !connection.isWebSocketConnected;

  return (
    <RailBadgesProvider>
      <DocSharingFlag />
      <TeamsProvider>
        <ContactsFlag />
        <div className="frame">
          <Rail />
          <div className="stage">
            {enabled("search") && (
              <Suspense fallback={null}>
                <Palette />
              </Suspense>
            )}
            <DialogHost />
            {enabled("feedback") && <FeedbackHost />}
            <AnimatePresence>
              {problem && (
                <motion.button
                  type="button"
                  className="toast"
                  onClick={clearProblem}
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.16, ease: "easeOut" }}
                >
                  {problem}
                </motion.button>
              )}
            </AnimatePresence>
            {enabled("mac-sign-in") && <ConnectMac />}
            {enabled("presence") && (
              <Suspense fallback={null}>
                <PresenceOverlay />
              </Suspense>
            )}
            {reconnecting && (
              <p className="reconnecting" role="status">
                Reconnecting…
              </p>
            )}
            {loaded && <Page route={route} />}
          </div>
        </div>
      </TeamsProvider>
    </RailBadgesProvider>
  );
}

/** Pages swap with a short fade, no exit wait: switching pages is frequent, so it stays quick. */
function Page({ route }: { route: Route }) {
  // Threads (home, new, job) stays mounted across those routes, outside the keyed frame, so its
  // sidebar keeps its filter and search; only its main pane changes with the thread.
  if (route.name === "home" || route.name === "new" || route.name === "job" || route.name === "inbox") {
    return (
      <div className="page-frame">
        <Threads
          id={route.name === "job" ? route.id : undefined}
          blank={route.name === "new"}
          inbox={
            route.name === "inbox" ? (
              <PageBoundary>
                <Suspense fallback={null}>
                  <InboxPage />
                </Suspense>
              </PageBoundary>
            ) : undefined
          }
        />
      </div>
    );
  }
  const key =
    route.name === "routine" ||
    route.name === "routine-tools" ||
    route.name === "routine-advanced" ||
    route.name === "briefing"
      ? `${route.name}-${route.id}`
      : route.name === "content"
        ? `content-${route.section}-${route.id ?? ""}`
        : route.name;
  return (
    // Pages change without a content animation, so the page appears at once.
    <div key={key} className="page-frame">
      <PageBoundary>
        <Suspense fallback={null}>
          {route.name === "team" && <TeamArea tab={route.tab} />}
          {route.name === "team-account" && <Settings section="team" accountId={route.id} />}
          {route.name === "team-activity" && <Settings section="team" activityTeamId={route.id} />}
          {route.name === "settings" &&
            (enabled("settings") ? (
              <Settings section={route.section} />
            ) : route.section === "permissions" ? (
              <ToolPermissionsPage />
            ) : (
              <GoogleConnectionsPage />
            ))}
          {route.name === "you" && <Settings section="you" />}
          {route.name === "wiki" && <Wiki slug={route.slug} />}
          {route.name === "foryou" && <ForYou />}
          {route.name === "briefing" && <BriefingPage id={route.id} />}
          {route.name === "powers" && <Powers tab={route.tab} />}
          {route.name === "routine" && <RoutineDetail id={route.id} />}
          {route.name === "routine-tools" && <RoutineToolsPage id={route.id} />}
          {route.name === "routine-advanced" && <RoutineAdvanced id={route.id} />}
          {route.name === "routine-help" && <RoutineHelp />}
          {route.name === "content" && <ContentPage route={route} />}
          {route.name === "notfound" && <NotFound />}
        </Suspense>
      </PageBoundary>
    </div>
  );
}

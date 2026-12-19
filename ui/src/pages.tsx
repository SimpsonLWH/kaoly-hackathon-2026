import { AnimatePresence, motion } from "motion/react";
import {
  type ComponentProps,
  createContext,
  lazy,
  type ReactNode,
  Suspense,
  useContext,
  useMemo,
  useState,
} from "react";
import { useAgentLook } from "./agent-look";
import { api } from "./backend/api";
import { eur } from "./backend/live";
import { useQuery } from "./backend/react";
import { useAuthActions } from "./auth-actions";
import { BrandIcon } from "./brand-icon";
import { type MentionRoutine, routineIcon } from "./composer-mentions";
import { connectRequested } from "./connect";
import { AGENT } from "./data/adapt";
import { useKnownPeople } from "./data/people";
import { useMentionRoutines } from "./data/routines";
import { useServerDraft } from "./data/server-draft";
import { useThreadData } from "./data/thread-source";
import { NEW_THREAD_DRAFT } from "./drafts";
import { enabled } from "./features";
import { HomeDaily } from "./home-card";
import { INVITE_HINT, markSigningIn, takeSigningIn } from "./invite-only-model";
import { firstName, partOfDay } from "./model";
import { applyDestination, takeDestination } from "./new-menu";
import { plainError } from "./request";
import { go, returnPath, takePrefill } from "./router";
import { useSingleFlight } from "./single-flight";
import { startJob, useStore } from "./store";
import { TeamRequests } from "./team";
import { JoinRequestCards, TeamInviteCards } from "./team-invites";
import { useTeams } from "./teams-context";
import { AGENT_NAME } from "./thread-panel-model";
import { AgentLogo, Composer, SPRING, useAgentSlug } from "./ui";
import "./sign-in.css";

// The test code field (ADR 0010). Its build flag is set only by the local dev server the end-to-end harness starts
// (vite.config.ts); in any other build the condition is a constant false and the import is never emitted.
const TestSignInField =
  import.meta.env.VITE_SPLIT_TEST_SIGN_IN === "1" ? lazy(() => import("./test-sign-in-field")) : null;

// Sign-in: a centred card on the page, the logo, the heading, the provider buttons, a quiet "or", and
// the email link in the same button style. Each way in shows only once its backend exists (features.ts).

export function SignIn() {
  const { signIn } = useAuthActions();
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  // Signed out because the sign-in ran out (not by choice): one plain line says so.
  const expired = useStore((s) => s.signedOut);
  const [problem, setProblem] = useState<string | null>(
    expired ? "Please sign in again." : takeSigningIn() ? INVITE_HINT : null,
  );

  // One sign-in at a time: every way in shares it, and the pressed one shows busy.
  const { busy, run } = useSingleFlight();

  function emailLink(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    void run("email", async () => {
      setState("sending");
      setProblem(null);
      try {
        await signIn("email", { email: email.trim() });
        setState("sent");
      } catch (err) {
        setProblem(plainError(err));
        setState("idle");
      }
    });
  }

  function oauth(provider: "google" | "apple") {
    void run(provider, async () => {
      setProblem(null);
      try {
        // Convex Auth sends the browser to the provider and back here, signed in, on the page you were opening
        // (a thread's link, say). Here is this app's own address, so a preview comes back to itself; the backend
        // accepts only SITE_URL or one of our previews (convex/lib/signInReturn.ts).
        // Noted first: an email that is not on the invite list comes back from the provider signed out, with nothing to say why.
        markSigningIn();
        await signIn(provider, { redirectTo: `${location.origin}${returnPath(location.pathname)}` });
      } catch (err) {
        setProblem(plainError(err, "That sign-in didn't work. Try again."));
      }
    });
  }

  const google = enabled("sign-in-google");
  const apple = enabled("sign-in-apple");
  const byEmail = enabled("sign-in-email");

  return (
    <main className="sign-in">
      <motion.section
        className="si-card"
        aria-labelledby="si-title"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={SPRING}
      >
        <div className="si-logo">
          <AgentLogo size={28} />
          <span className="si-wordmark">Kaoly</span>
        </div>
        <h1 id="si-title" className="si-title">
          Sign in to Kaoly
        </h1>
        {enabled("mac-sign-in") && connectRequested() && <p className="si-lead">Sign in to connect your Mac.</p>}
        <AnimatePresence mode="wait" initial={false}>
          {state === "sent" ? (
            <motion.p
              key="sent"
              className="si-lead"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              Check your email. The link signs you in here. If nothing comes, Kaoly may be invite-only right now: ask
              the person who invited you to add your email.
            </motion.p>
          ) : (
            <motion.div
              key="form"
              className="si-options"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              {google && (
                <button type="button" className="si-button" disabled={busy !== null} onClick={() => oauth("google")}>
                  <BrandIcon name="google" size={20} />
                  <span>{busy === "google" ? "Opening Google…" : "Continue with Google"}</span>
                </button>
              )}
              {TestSignInField && (
                <Suspense fallback={null}>
                  <TestSignInField busy={busy} run={run} setProblem={setProblem} />
                </Suspense>
              )}
              {apple && (
                <button type="button" className="si-button" disabled={busy !== null} onClick={() => oauth("apple")}>
                  <BrandIcon name="apple" size={20} mode="mono" />
                  <span>{busy === "apple" ? "Opening Apple…" : "Continue with Apple"}</span>
                </button>
              )}
              {byEmail && (google || apple) && (
                // biome-ignore lint/a11y/useFocusableInteractive: a decorative menu divider; a separator is not a focus target, so it needs no tab stop
                // biome-ignore lint/a11y/useAriaPropsForRole: a decorative menu divider; a separator is not a focus target, so it needs no tab stop
                <div className="si-or" role="separator">
                  <span>or</span>
                </div>
              )}
              {byEmail && (
                <form onSubmit={emailLink} className="si-form">
                  <input
                    className="si-input"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="you@company.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    aria-label="Email"
                  />
                  <button type="submit" className="si-button" disabled={state === "sending" || busy !== null}>
                    <span>{state === "sending" ? "Sending…" : "Continue with email"}</span>
                  </button>
                </form>
              )}
            </motion.div>
          )}
        </AnimatePresence>
        {problem && (
          <p className="si-problem" role="alert">
            {problem}
          </p>
        )}
      </motion.section>
    </main>
  );
}

/** Extra copy under the greeting. Empty in the app; the landing demo fills it with the morning line. */
export const HomeLeadContext = createContext<ReactNode | null>(null);

async function startFromHome(text: string, _mode: unknown, files: Parameters<typeof startJob>[1]) {
  const id = await startJob(text, files);
  // Didn't start: the composer keeps what was typed.
  if (!id) return false;
  // A destination picked from New ⌄ (Pinned or a collection) files the thread there.
  if (enabled("collections")) await applyDestination(id, takeDestination()).catch(() => undefined);
  go({ name: "job", id });
}

/** The new-thread box: the same one a thread has, with @ for your routines, your AI employee, your other threads and people you know. */
export function HomeComposer(props: {
  prefill: ComponentProps<typeof Composer>["initial"];
  serverDraft: ComponentProps<typeof Composer>["serverDraft"];
  /** Off on the team overview, where the box sits below the cards and focusing it would scroll the page. */
  autoFocus?: boolean;
}) {
  const { useThreadHome } = useThreadData();
  const home = useThreadHome();
  const look = useAgentLook();
  const mentionRoutines = useMentionRoutines();
  const routines = useMemo<MentionRoutine[]>(
    () => mentionRoutines.map((r) => ({ ...r, icon: routineIcon([]) })),
    [mentionRoutines],
  );
  const threads = useMemo(() => (home?.threads ?? []).map((t) => ({ id: t.id, title: t.title })), [home]);
  const me = useStore((s) => s.dashboard?.myName) ?? "";
  return (
    <Composer
      large
      modes
      needsConnection
      autoFocus={props.autoFocus ?? true}
      draftKey={NEW_THREAD_DRAFT}
      serverDraft={props.serverDraft}
      // No prefill is undefined, not "": an empty one would count as a prefill and stop the saved draft (browser or server) filling the box.
      initial={props.prefill || undefined}
      placeholder="What needs doing?"
      accent={look.accent}
      mentions={{
        ...(enabled("people-search") && enabled("mention-people") ? { useKnown: useKnownPeople } : {}),
        people: [],
        routines,
        threads,
        agent: { name: look.name, owner: me, slug: look.slug },
      }}
      onSend={startFromHome}
    />
  );
}

/** Pending invitations and approvals. */
export function HomeTeamInvites() {
  const now = useTeams();
  return (
    <>
      <TeamInviteCards invites={now?.invites ?? []} />
      <JoinRequestCards requests={now?.reviews ?? []} />
    </>
  );
}

type Totals = { pipeline: number; billable_candidate: number; overdue_cash: number; scenario: number };

/** Internal decisions for this browser session. */
function counterLine(counter: { session?: Totals } | null | undefined): string | null {
  const t = counter?.session;
  if (!t) return null;
  const parts = [
    t.pipeline > 0 ? `${eur(t.pipeline)} in quotes approved` : null,
    t.billable_candidate > 0 ? `${eur(t.billable_candidate)} in invoice drafts approved` : null,
  ].filter(Boolean);
  return parts.length ? `This session: ${parts.join(" · ")} (excl. VAT)` : null;
}

export function Home() {
  const homeLead = useContext(HomeLeadContext);
  // Inside the landing demo the greeting is a paragraph, so the page keeps one h1.
  const Title = homeLead ? "p" : "h1";
  const serverDraft = useServerDraft();
  // The greeting uses only a name the person chose in Settings; with none it is the time of day alone.
  const me = useStore((s) => s.dashboard?.callName);
  const pembleName = useStore((s) => s.dashboard?.names?.[AGENT]) ?? AGENT_NAME;
  const [prefill] = useState(takePrefill);
  const slug = useAgentSlug();
  const counter = counterLine(useQuery(api.kaoly.counter, homeLead ? "skip" : {}));
  return (
    <main className="home">
      {enabled("team-sharing") && <TeamRequests />}
      <div className="home-top">
        {homeLead && enabled("team") && <HomeTeamInvites />}
        <div className="home-greeting">
          {homeLead && <AgentLogo size={44} slug={slug} face="tom" faceSize={150} />}
          <Title className="home-title">
            {homeLead ? (me ? `${partOfDay()}, ${firstName(me)}` : partOfDay()) : "Brévane’s AI team"}
          </Title>
          {homeLead}
          <p className="lead">{homeLead ? `Say what needs doing. ${pembleName} works out who to bring in, and you check before anyone is asked.` : "Draft repair quotes from Brévane’s data, then review them before anything goes out."}</p>
        </div>
        {!homeLead && <HomeDaily />}
        {!homeLead && counter && <p className="home-demo-counter">{counter}</p>}
        {!homeLead && enabled("team") && <HomeTeamInvites />}
      </div>
      <div className="home-composer">
        {/* In the landing demo the box keeps nothing: no browser draft, no server write, and no @ menu. */}
        {homeLead ? (
          <Composer large needsConnection placeholder="What needs doing?" onSend={startFromHome} />
        ) : (
          <HomeComposer prefill={prefill} serverDraft={serverDraft} />
        )}
      </div>
    </main>
  );
}

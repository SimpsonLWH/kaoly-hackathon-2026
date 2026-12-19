import { CONVEX_URL } from "./data/backend";
import { Landing } from "./landing";
import { siteUrl } from "./picture";

// The landing page with its one call to the backend: the waitlist, over the public HTTP route (convex/waitlistRoute.ts), open to anyone, with no
// sign-in. The route reads the requester's address to limit each caller; the address is never sent from here.

// Sends one address to the route and returns the answer to show. A refusal carries its words in `data`, which joinProblem shows.
export async function joinWaitlist(
  email: string,
  fetcher: typeof fetch = fetch,
  cloud: string | undefined = CONVEX_URL,
): Promise<string> {
  if (!cloud) throw new Error("VITE_CONVEX_URL is not set.");
  const res = await fetcher(`${siteUrl(cloud)}/waitlist`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
  const body = (await res.json().catch(() => null)) as { message?: unknown } | null;
  const message = typeof body?.message === "string" ? body.message : undefined;
  if (!res.ok || message === undefined) throw Object.assign(new Error("waitlist"), { data: message });
  return message;
}

// Vercel Web Analytics, on the landing page only: visitors, pages, referrers and countries, with no cookies. The app itself doesn't load it.
// Each successful waitlist join is one "waitlist_join" event, so the dashboard shows how many visitors joined.
let analyticsOn = false;
function startAnalytics() {
  if (analyticsOn || typeof window === "undefined") return;
  analyticsOn = true;

}

export function LandingEntry() {
  startAnalytics();
  // Development only: ?waitlist-stub=1 answers the join at once, so the success state can be captured without the live call.
  // A production build drops this branch.
  if (import.meta.env.DEV && new URLSearchParams(location.search).get("waitlist-stub") === "1") {
    return <Landing join={async () => "You're on the list. Your AI employee will be in touch when there is a place."} />;
  }
  // This hackathon build has no waitlist service, so the form stores nothing and says so.
  return <Landing join={async () => "Thanks. This is the Kaoly demo for Brévane: nothing was stored and no email will be sent."} />;
}


// The live app sent page views to its analytics. Nothing leaves this page.
function noteEvent(_name: string, _data?: Record<string, unknown>): void {}

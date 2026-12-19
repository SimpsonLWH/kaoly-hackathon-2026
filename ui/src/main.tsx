// First, so Google's answer to a consent is read and taken out of the address before the router runs.
import "./consent-return";
// Then an invite link's code is kept, before the router replaces the address.
import "./referral-capture";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { installChunkReload } from "./chunk-reload";
import { extrasHidden } from "./features";
import "./tokens.css";
import "./app.css";
// The frame (the rail, popovers, sub-nav) and its hover captions, after app.css so they win.
import "./frame.css";
import "./hover.css";
import "./touch.css";
// Motion last: the hover fills, accordions and reduced-motion rules (motion.ts holds the JS timings).
import "./motion.css";
import { parse } from "./router";
import { applyTheme, followThemeFromOtherTabs, savedTheme } from "./team-settings-model";
import { installTooltips } from "./tooltip";

// A tab left open across a deploy reloads once when a chunk has gone (src/chunk-reload.ts).
installChunkReload();

// The theme picked in Settings → Appearance, before the first paint.
// The reference follows the system theme and has no Theme setting; ours (Settings, Theme) is one of the extra screens.
// While they are hidden the page is light whatever the system says, and a saved choice is kept for when Theme comes back.
if (extrasHidden()) document.documentElement.setAttribute("data-theme", "light");
else applyTheme(savedTheme());
if (!extrasHidden()) followThemeFromOtherTabs();
installTooltips();

// A thread link the visitor cannot open is caught by ThreadBoundary, which goes home: that is expected, so it is not logged.
const root = createRoot(document.getElementById("root") as HTMLElement, {
  onCaughtError: (error, info) => {
    if (error instanceof Error && error.message === "thread unavailable") return;
    console.error(error, info.componentStack);
  },
});

// The mock-ups (src/mock): the same screens over their own fixtures, reached with ?mock=wiki and the
// other names the screen at the end of src/mock/index.tsx lists.
const mock = new URLSearchParams(location.search).get("mock");
const route = parse(location.pathname);

if (mock) {
  void import("./mock").then(({ MockApp }) =>
    root.render(
      <StrictMode>
        <MockApp />
      </StrictMode>,
    ),
  );
} else if (location.pathname === "/shared-doc") {
  // A shared document's guest page: no sign-in and no app, only the page itself. Kept out of search.
  const robots = document.createElement("meta");
  robots.name = "robots";
  robots.content = "noindex";
  document.head.append(robots);
  void import("./guest-doc-page").then(({ GuestDocPage }) =>
    root.render(
      <StrictMode>
        <GuestDocPage />
      </StrictMode>,
    ),
  );
} else if (location.pathname === "/court" || location.pathname === "/clerk") {
  // The court scene and its clerk console: no sign-in and no app, only the stage. Kept out of search.
  const robots = document.createElement("meta");
  robots.name = "robots";
  robots.content = "noindex";
  document.head.append(robots);
  const clerk = location.pathname === "/clerk";
  void (clerk ? import("./court-clerk") : import("./court-stage")).then((m) => {
    const Page = "CourtClerk" in m ? m.CourtClerk : m.CourtStage;
    root.render(
      <StrictMode>
        <Page />
      </StrictMode>,
    );
  });
} else if (route.name === "welcome") {
  // The public front door, at /welcome. The app itself is at every other address.
  // The hero's texture starts downloading now, alongside the landing's code, rather than once the page has drawn.
  const hero = document.createElement("link");
  hero.rel = "preload";
  hero.as = "image";
  hero.href = matchMedia("(max-width: 600px)").matches ? "/landing/bg-rust-phone.webp" : "/landing/bg-rust.webp";
  hero.setAttribute("fetchpriority", "high");
  document.head.append(hero);
  void import("./landing-entry").then(({ LandingEntry }) =>
    root.render(
      <StrictMode>
        <LandingEntry />
      </StrictMode>,
    ),
  );
} else {
  // The app loads as its own chunk, so the landing page never downloads or runs it.
  void import("./start").then(({ startScreen }) => root.render(<StrictMode>{startScreen()}</StrictMode>));
}

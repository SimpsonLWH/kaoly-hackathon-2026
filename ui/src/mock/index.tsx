// The live app's own styles for the pieces the mock-ups reuse: the Threads column and thread, the
// composer, the wiki, and the agent character grid. Then the mock-ups' own styles.
import "../threads.css";
import "../threads-sidebar.css";
import "../threads-job.css";
import "../threads-message.css";
import "../composer.css";
import "../wiki.css";
import "../settings-modal.css";
import "../needs-go.css";
import "../content.css";
import "../agent-character.css";
import { ConvexProvider } from "../backend/react";
import { serveMockCalls } from "../api";
import { fakeConvex } from "../data/fake-convex";
import { AccessMock } from "./access";
import { ContactsMock } from "./contacts";
import { ContentMock, serveContent } from "./content-pages";
import { DocSharingMock } from "./doc-sharing";
import { forYouList, forYouSummary } from "./foryou-data";
import { ForYouMock } from "./foryou-screen";
import { InboxMock } from "./inbox";
import { OverlayMock } from "./overlay";
import { PrivacyMock } from "./privacy";
import { seedAsh } from "./seed";
import { SettingsOverviewMock } from "./settings-overview";
import { TeamMock } from "./team";
import { ThreadMock } from "./thread-screen";
import { ToolsMock } from "./tools";
import { WikiMock } from "./wiki";

seedAsh();
serveMockCalls(serveContent);

// Entry for the mock-ups. Reached only with ?mock=, from main.tsx; the live app never loads this.
// ?mock=wiki&page=... is the wiki; the other names are in the line MockScreen ends with.
// Hooks that read Convex (the teams read, the org read) find a client that answers every query "still loading", so a
// mock screen mounts as App would without a server. The team mock brings its own fuller one.
const IDLE = fakeConvex({
  "forYou:list": (args) => {
    const page = forYouList(String(args.section ?? "all"));
    return { page, isDone: true, continueCursor: "" };
  },
  "forYou:summary": () => forYouSummary(),
});

// A write is accepted and forgotten, as the other mock data is.
(IDLE.client as unknown as { mutation: unknown }).mutation = async () => undefined;

export function MockApp() {
  return (
    <ConvexProvider client={IDLE.client}>
      <MockScreen />
    </ConvexProvider>
  );
}

function MockScreen() {
  const params = new URLSearchParams(location.search);
  if (params.get("mock") === "wiki") return <WikiMock page={params.get("page")} />;
  if (params.get("mock") === "privacy") return <PrivacyMock params={params} />;
  if (params.get("mock") === "settings") return <SettingsOverviewMock params={params} />;
  if (params.get("mock") === "contacts") return <ContactsMock params={params} />;
  if (params.get("mock") === "tools") return <ToolsMock params={params} />;
  if (params.get("mock") === "access") return <AccessMock params={params} />;
  if (params.get("mock") === "inbox") return <InboxMock params={params} />;
  if (params.get("mock") === "docs") return <DocSharingMock params={params} />;
  if (["library", "powers", "search", "help"].includes(params.get("mock") ?? ""))
    return <ContentMock params={params} />;
  if (params.get("mock") === "thread") return <ThreadMock />;
  if (params.get("mock") === "team") return <TeamMock params={params} />;
  if (params.get("mock") === "foryou") return <ForYouMock />;
  if (params.get("mock") === "briefing") return <ForYouMock briefing />;
  if (params.get("mock") === "overlay") return <OverlayMock frame={Number(params.get("frame") ?? "1")} />;
  return (
    <p style={{ padding: 24 }}>
      Unknown mock. Try ?mock=wiki, foryou, thread, team, inbox, tools, access, docs, contacts, privacy, settings,
      library, powers, search, help or overlay.
    </p>
  );
}

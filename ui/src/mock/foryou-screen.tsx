import { ConvexProvider } from "../backend/react";
import { fakeConvex } from "../data/fake-convex";
import { BriefingPage, ForYou } from "../foryou";
import { InboxBellContext } from "../inbox-source";
import { useRoute } from "../router";
import { AppFrame } from "./shell";
import { ThreadMock } from "./thread-screen";

// For you as App mounts it: the real page in the app's frame, with Ash's fixed data from foryou-data.ts. The rail's bell
// gets the same fixed counts as the thread screen, so no Convex query runs here.
// ?teamroutine=1 adds the "From your team" cards: a team that shares two routines, one of them already added.
function teamFake(on: boolean) {
  const fake = fakeConvex({
    "teams:listMine": () => (on ? [{ teamId: "t1", name: "Northwind sales", role: "member" }] : []),
    "teamRoutines:list": () => [
      {
        routineId: "r1",
        name: "Weekly pipeline recap",
        description: "Every Friday, a short recap of deals that moved this week.",
        installable: true,
      },
      {
        routineId: "r2",
        name: "Customer call notes",
        description: "After each customer call, file the notes where the team can find them.",
        installable: true,
      },
      { routineId: "r3", name: "Quarter-end checklist", description: "", installable: true },
    ],
    "teamRoutineInstalls:mine": () => [{ templateId: "r3" }],
  });
  (fake.client as unknown as { mutation: () => Promise<unknown> }).mutation = () =>
    Promise.resolve({ installId: "i1", routineId: "r1" });
  // The briefing page reads one briefing by id straight from the client.
  (fake.client as unknown as { query: () => Promise<unknown> }).query = () =>
    Promise.resolve({
      id: "b-daily",
      kind: "daily",
      at: Date.now(),
      title: "Your morning briefing",
      markdown: "Two meetings today. Priya wants the renewal numbers before the 2pm call.",
      help: [{ label: "Draft replies to the emails that need an answer", kind: "task", text: "Draft replies" }],
    });
  return fake.client;
}
const TEAM_CLIENT = teamFake(new URLSearchParams(location.search).get("teamroutine") === "1");
const BELL = { waiting: 3, answerable: 3, unread: 1, onApproveAll: () => undefined };

export function ForYouMock({ briefing }: { briefing?: boolean }) {
  // A card that opens a thread goes to its thread, the same route App mounts.
  const route = useRoute();
  if (route.name === "job") return <ThreadMock id={route.id} />;
  return (
    <ConvexProvider client={TEAM_CLIENT}>
      <InboxBellContext.Provider value={BELL}>
        <AppFrame>{briefing ? <BriefingPage id="b-daily" /> : <ForYou />}</AppFrame>
      </InboxBellContext.Provider>
    </ConvexProvider>
  );
}

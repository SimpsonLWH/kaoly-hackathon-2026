import { ConvexProvider } from "../backend/react";
import { getFunctionName } from "../backend/server";
import { fakeConvex } from "../data/fake-convex";
import { DialogHost } from "../dialogs";
import { setDocSharingOn } from "../doc-sharing-flag";
import { TeamArea } from "../team-frame";
import { applyTheme } from "../team-settings-model";
import { TeamsProvider } from "../teams-context";
import "../settings-modal.css";
import "../team.css";

// ?mock=docs&state=full|empty (&theme=light|dark): the team Files page over a stand-in for the backend, so the real screen
// can be looked at with no sign-in.

const NOW = Date.now();

export function DocSharingMock({ params }: { params: URLSearchParams }) {
  const theme = params.get("theme");
  if (theme === "light" || theme === "dark") applyTheme(theme);
  const full = (params.get("state") ?? "full") === "full";
  let docs = full
    ? [
        {
          id: "d1",
          fileName: "Q4 launch plan",
          createdAt: NOW - 3 * 864e5,
          linkOn: true,
          grants: [
            { id: "g1", kind: "email", email: "henry@acme.example" },
            { id: "g2", kind: "team", teamId: "t1" },
          ],
        },
        { id: "d2", fileName: "Hiring notes", createdAt: NOW - 864e5, linkOn: false, grants: [] },
      ]
    : [];
  const withMe = full
    ? [
        { id: "d9", fileName: "Pricing review", sharedBy: "Priya Raman", viaTeam: false, createdAt: NOW - 864e5 },
        { id: "d8", fileName: "Offsite agenda", sharedBy: "Eli Lourens", viaTeam: true, createdAt: NOW - 2 * 864e5 },
      ]
    : [];
  setDocSharingOn(true);
  const fake = fakeConvex({
    "docSharing:mine": () => docs,
    "docSharing:sharedWithMe": () => withMe,
    "teams:enabled": () => true,
    "teams:listMyInvites": () => [],
    "teams:listMine": () => [
      { teamId: "t1", name: "Growth", role: "member" },
      { teamId: "t2", name: "Design", role: "admin" },
    ],
    "connections:list": () => [
      {
        _id: "a1",
        accountEmail: "ash@acme.example",
        status: "active",
        products: ["gmail", "calendar"],
        missing: [],
        paused: [],
        revoke: null,
        message: null,
      },
    ],
  });
  const client = fake.client as unknown as { mutation: unknown; action: unknown; query: unknown };
  client.mutation = async (ref: never, args: Record<string, unknown>) => {
    const name = getFunctionName(ref);
    if (name === "docSharing:unshare") docs = docs.filter((d) => d.id !== args.docId);
    if (name === "docSharing:removeGrant")
      docs = docs.map((d) => ({ ...d, grants: d.grants.filter((g) => g.id !== args.grantId) }));
    if (name === "docSharing:addPerson")
      docs = docs.map((d) =>
        d.id === args.docId
          ? { ...d, grants: [...d.grants, { id: `g${d.grants.length + 9}`, kind: "email", email: String(args.email) }] }
          : d,
      );
    if (name === "docSharing:addTeam")
      docs = docs.map((d) =>
        d.id === args.docId
          ? {
              ...d,
              grants: [...d.grants, { id: `g${d.grants.length + 9}`, kind: "team", teamId: String(args.teamId) }],
            }
          : d,
      );
    if (name === "docSharing:revokeLink") docs = docs.map((d) => (d.id === args.docId ? { ...d, linkOn: false } : d));
    if (name === "docSharing:makeLink") {
      docs = docs.map((d) => (d.id === args.docId ? { ...d, linkOn: true } : d));
      fake.update();
      return { secret: "test-share-secret-0001" };
    }
    fake.update();
  };
  client.action = async (ref: never, args: Record<string, unknown>) => {
    const name = getFunctionName(ref);
    if (name === "docSharing:chat")
      return { ok: true, text: "The launch is planned for 12 December. Pricing is still open and Priya owns it." };
    docs = [
      { id: `d${docs.length + 5}`, fileName: "New shared document", createdAt: NOW, linkOn: false, grants: [] },
      ...docs,
    ];
    fake.update();
    return { docId: "d5" };
  };
  client.query = async () => ({ fileName: "Pricing review" });
  return (
    <ConvexProvider client={fake.client}>
      <TeamsProvider>
        <DialogHost />
        <div className="stage" style={{ height: "100vh" }}>
          <TeamArea tab="files" />
        </div>
      </TeamsProvider>
    </ConvexProvider>
  );
}

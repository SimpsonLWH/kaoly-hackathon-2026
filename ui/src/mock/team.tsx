import { ConvexProvider } from "../backend/react";
import { getFunctionName } from "../backend/server";
import { ConvexError } from "../backend/values";
import { fakeConvex, pagedMessages } from "../data/fake-convex";
import { DialogHost } from "../dialogs";
import type { TeamTab } from "../router";
import { Settings } from "../settings";
import { TeamArea } from "../team-frame";
import { JoinRequestCards, TeamInviteCards } from "../team-invites";
import { applyTheme } from "../team-settings-model";
import { TeamsProvider } from "../teams-context";
import "../settings-modal.css";
import "../frame.css";
import "../team.css";

// ?mock=team&state=owner|admin|member|invited|empty|join|off (&theme=light|dark): the Team page and the invitation cards over a stand-in
// for the backend, so the real screens can be looked at with no sign-in. &view=home shows the cards as Home does.

type Role = "owner" | "admin" | "member";
interface Person {
  userId: string;
  name: string;
  email: string;
  role: Role;
}

const ME = "u-me";
const FIRST = ["Priya", "Henry", "Mina", "Sam", "Lee", "Omar", "Ines", "Tobi", "Noor", "Jules"];
const LAST = ["Raman", "Cole", "Okoro", "Berg", "Silva", "Khan", "Dubois", "Mori", "Adeyemi", "Lund"];

export function TeamMock({ params }: { params: URLSearchParams }) {
  const theme = params.get("theme");
  if (theme === "light" || theme === "dark") applyTheme(theme);
  const state = params.get("state") ?? "owner";
  const role: Role = state === "member" ? "member" : state === "admin" ? "admin" : "owner";
  let people: Person[] = [
    { userId: ME, name: "Ash Thapa", email: "ash@acme.example", role },
    { userId: "u-priya", name: "Priya Raman", email: "priya@acme.example", role: role === "owner" ? "admin" : "owner" },
    { userId: "u-henry", name: "Henry Cole", email: "henry@acme.example", role: "member" },
  ];
  let waiting = [{ inviteId: "i1", email: "mina@acme.example", role: "member", expiresAt: Date.now() + 10 * 864e5 }];
  let incoming =
    state === "invited"
      ? [
          {
            inviteId: "in1",
            teamName: "Northwind sales",
            invitedByName: "Priya Raman",
            role: "member",
            expiresAt: 9e12,
          },
        ]
      : [];
  const org = state === "org";
  let onTeam = state === "owner" || state === "member" || state === "admin" || org;
  const company = Array.from({ length: 120 }, (_, i) => ({
    userId: `u-c${i}`,
    name: i === 0 ? "Ash Thapa" : `${FIRST[i % FIRST.length]} ${LAST[(i * 7) % LAST.length]}`,
    email: `${i === 0 ? "ash" : `${FIRST[i % FIRST.length]}.${LAST[(i * 7) % LAST.length]}${i}`.toLowerCase()}@acme.example`,
    role: i === 0 ? "owner" : i < 4 ? "admin" : "member",
    joinedAt: 1,
  }));
  let sharing = true;
  let teamLevel = "normal";
  let myLevel: string | null = null;
  let suggestions = [
    { id: "r1", kind: "share_note", text: "Share your Q4 pricing note with Northwind sales?" },
    {
      id: "r2",
      kind: "ask_contact",
      text: "You asked Priya about the renewal deadline before. Ask Priya's AI employee again?",
    },
  ];
  let autoConnect = true;
  let policy: "invite" | "request" | "open" = "request";
  let domains = ["acme.example"];
  let asking = [
    { requestId: "r1", teamId: "t1", userId: "u-sam", name: "Sam Okoro", email: "sam@acme.example", createdAt: 1 },
    { requestId: "r2", teamId: "t1", userId: "u-lee", name: null, email: "lee@acme.example", createdAt: 2 },
  ];
  let notes = [
    {
      id: "c1",
      text: "Renewals close on the 15th of each month.",
      at: 3,
      by: { userId: "u-priya", name: "Priya Raman" },
      shared: false,
      canRemove: role !== "member",
    },
    {
      id: "c2",
      text: "Northwind's buyer prefers a short email before any call.",
      at: 2,
      by: { userId: ME, name: "Ash Thapa" },
      shared: true,
      canRemove: true,
    },
    {
      id: "c3",
      text: "Pricing sheet lives in the Sales folder, updated each quarter.",
      at: 1,
      by: { userId: "u-henry", name: "Henry Cole" },
      shared: false,
      canRemove: role !== "member",
    },
  ];
  let joinable = [
    {
      teamId: "t9",
      name: "Acme sales",
      createdByName: "Priya Raman",
      memberCount: 6,
      policy: "request",
      requested: false,
    },
  ];
  const feed = [
    { id: "a1", kind: "join_requested", role: null, at: Date.now() - 36e5, actorName: "Sam Okoro", targetName: null },
    { id: "a2", kind: "joined", role: null, at: Date.now() - 864e5, actorName: "Henry Cole", targetName: null },
    {
      id: "a3",
      kind: "role_changed",
      role: "admin",
      at: Date.now() - 2 * 864e5,
      actorName: "Ash Thapa",
      targetName: "Priya Raman",
    },
    { id: "a4", kind: "created", role: null, at: Date.now() - 5 * 864e5, actorName: "Ash Thapa", targetName: null },
  ];
  type Mode = "all" | "restricted" | "routinesOnly";
  let accounts: { connectionId: string; accountEmail: string; mode: Mode; userIds: string[]; status: string }[] = [
    { connectionId: "c1", accountEmail: "sales@acme.example", mode: "all", userIds: [], status: "active" },
    {
      connectionId: "c2",
      accountEmail: "support@acme.example",
      mode: "restricted",
      userIds: [ME, "u-priya"],
      status: "active",
    },
  ];
  const floors: Record<string, [Role, Role]> = {
    "access.manage": ["admin", "admin"],
    "access.read": ["member", "member"],
    "connection.manage": ["member", "member"],
    "domain.associate": ["admin", "admin"],
    "member.approve_request": ["admin", "admin"],
    "member.invite": ["admin", "admin"],
    "team_routine.create": ["member", "member"],
    "team_routine.share": ["admin", "owner"],
    "skill.create": ["admin", "admin"],
  };
  const me = () => people.find((p) => p.userId === ME) as Person;
  const off = new ConvexError("Teams aren't available yet.");

  const sharedRows = [
    {
      id: "l1",
      at: Date.now() - 12 * 60_000,
      asker: "Priya Raman",
      via: "a2a",
      question: "When does the Northwind renewal close?",
      shared: "On the 15th. Legal signed off last week and procurement is the last step.",
      sources: [{ kind: "claim", ref: "Northwind renewal notes" }],
    },
    {
      id: "l2",
      at: Date.now() - 3 * 36e5,
      asker: "Henry Cole",
      via: "team_memory",
      question: "Who owns the Acme onboarding?",
      shared: "Mina Okafor leads it, with Sam helping on data import.",
      sources: [{ kind: "claim", ref: "Acme onboarding plan" }],
    },
    {
      id: "l3",
      at: Date.now() - 5 * 36e5,
      asker: "Sam Okoro",
      via: "capped",
      question: "Anything on pricing?",
      shared: "",
      sources: [],
    },
  ];
  const fake = fakeConvex({
    "sharing:log": () => ({ rows: sharedRows, continueCursor: "", more: false }),
    // The team's chats page (threads.listTeam), newest first.
    "threads:listTeam": () => ({
      page: [
        { _id: "tc1", title: "Launch plan", updatedAt: Date.now() - 25 * 60_000, pinned: true },
        { _id: "tc2", title: "Rota for the week of 16 November", updatedAt: Date.now() - 5 * 3_600_000, pinned: false },
        { _id: "tc3", title: "Supplier call notes", updatedAt: Date.now() - 3 * 864e5, pinned: false },
      ],
      isDone: true,
      continueCursor: "",
    }),
    "users:me": () => ({ _id: ME }),
    "teams:enabled": () => state !== "off",
    "teams:listMine": () =>
      state === "off"
        ? off
        : org
          ? [
              { teamId: "t-all", name: "Acme", role: "owner", color: "#3b82f6", logoUrl: null },
              { teamId: "t1", name: "Northwind sales", role: me().role, color: "#5cc16b", logoUrl: null },
              { teamId: "t2", name: "Design", role: "member", color: "#d97757", logoUrl: null },
            ]
          : onTeam
            ? [{ teamId: "t1", name: "Northwind sales", role: me().role, color: "#5cc16b", logoUrl: null }]
            : [],
    "teams:listMyInvites": () => (state === "off" ? off : incoming),
    "orgs:mine": () =>
      org
        ? {
            state: "member",
            orgId: "o1",
            name: "Acme",
            everyoneTeamId: "t-all",
            role: "owner",
            domains: ["acme.example"],
            memberCount: company.length,
            maxMembers: 5000,
          }
        : state === "orgstart"
          ? { state: "can_create", domain: "acme.example" }
          : { state: "none" },
    "teams:membersPage": pagedMessages(company),
    "teams:details": (args) => ({
      teamId: args.teamId === "t-all" ? "t-all" : "t1",
      name: args.teamId === "t-all" ? "Acme" : "Northwind sales",
      role: me().role,
      abilities:
        me().role === "member"
          ? ["access.read", "connection.manage"]
          : [
              "member.invite",
              "access.read",
              "member.approve_request",
              "domain.associate",
              "access.manage",
              "connection.manage",
              "team.manage",
              "audit_log.read",
              "billing.manage",
            ],
      memberCount: args.teamId === "t-all" ? company.length : people.length,
      maxMembers: args.teamId === "t-all" ? 5000 : 50,
      autoConnect,
      description: "",
      color: "#5cc16b",
      logoUrl: null,
    }),
    "teams:members": () => people.map((p) => ({ ...p, joinedAt: 1 })),
    "teams:pendingInvites": () => waiting,
    "sharing:settings": () => ({ teamLevel, myLevel, capPerHour: 10 }),
    "sharingRecommendations:get": () => suggestions,
    "teamContacts:mySharing": () => ({
      teams: [{ teamId: "t1", name: "Northwind sales", sharing }],
      note: "Teammates can find the people you know, and you can find theirs. It works both ways, so turning it off hides theirs from you too.",
    }),
    "teamsJoin:joinSettings": () => ({ policy, domains }),
    "teamsJoin:listRequests": () => asking,
    "teamsJoin:listRequestsAwaitingMyReview": () =>
      onTeam && me().role !== "member" ? asking.map((r) => ({ ...r, teamName: "Northwind sales" })) : [],
    "teamsJoin:joinable": () => (onTeam ? [] : state === "join" ? joinable : []),
    "teamsJoin:activity": pagedMessages(feed),
    "teamsConnections:listForTeam": () =>
      state === "member"
        ? accounts
            .filter((a) => a.mode === "all" || a.userIds.includes(ME))
            .map((a) => ({ ...a, provider: "google", products: ["gmail", "calendar"], canUse: true, canManage: true }))
        : accounts.map((a) => ({
            ...a,
            provider: "google",
            products: ["gmail", "calendar"],
            canUse: true,
            canManage: true,
          })),
    "teamsAccess:rules": () =>
      Object.entries(floors).map(([ability, [d, c]]) => ({ ability, defaultRole: d, currentRole: c })),
    "teamMemory:facts": () => notes,
    "teamsAudit:audit": pagedMessages(feed.map((f) => ({ ...f, detail: null }))),
    "teamBilling:overview": () => ({
      plan: "free",
      planName: "Free",
      seats: people.length,
      pickPlan: "Pick a plan",
      plans: [],
    }),
  });
  (fake.client as unknown as { mutation: unknown }).mutation = async (ref: never, args: Record<string, unknown>) => {
    const name = getFunctionName(ref);
    if (name === "sharing:markPrivate")
      for (const r of sharedRows)
        if (r.sources.some((s) => s.ref === (args.target as { key?: string }).key))
          Object.assign(r, { markedPrivate: true });
    if (name === "teams:create") onTeam = true;
    if (name === "teams:accept") {
      incoming = [];
      onTeam = true;
    }
    if (name === "teams:decline") incoming = [];
    if (name === "teams:revoke") waiting = waiting.filter((w) => w.inviteId !== args.inviteId);
    if (name === "teams:remove") people = people.filter((p) => p.userId !== args.userId);
    if (name === "teams:leave") onTeam = false;
    if (name === "teamSettings:update") return { ok: true };
    if (name === "teams:setRole")
      people = people.map((p) => (p.userId === args.userId ? { ...p, role: args.role as Role } : p));
    if (name === "teamsLinks:setAutoConnect") autoConnect = args.on as boolean;
    if (name === "teamContacts:setSharing") sharing = args.on as boolean;
    if (name === "sharing:setTeamLevel") teamLevel = args.level as string;
    if (name === "sharing:setMyLevel") myLevel = args.level as string | null;
    if (name === "sharingRecommendations:markSeen")
      suggestions = suggestions.filter((x) => !(args.ids as string[]).includes(x.id));
    if (name === "teamsJoin:setJoinPolicy") policy = args.policy as typeof policy;
    if (name === "teamsJoin:addJoinDomain") domains = [...domains, String(args.domain)];
    if (name === "teamsJoin:removeJoinDomain") domains = domains.filter((d) => d !== args.domain);
    if (name === "teamsJoin:approveRequest" || name === "teamsJoin:ignoreRequest")
      asking = asking.filter((r) => r.requestId !== args.requestId);
    if (name === "teamsJoin:join") joinable = joinable.map((j) => ({ ...j, requested: true }));
    if (name === "teamMemory:withdraw") notes = notes.filter((n) => n.id !== args.claimId);
    if (name === "teamMemory:addFact")
      notes = [
        {
          id: `c${notes.length + 9}`,
          text: String(args.text),
          at: Date.now(),
          by: { userId: ME, name: "Ash Thapa" },
          shared: false,
          canRemove: true,
        },
        ...notes,
      ];
    if (name === "teamsConnections:setAccess")
      accounts = accounts.map((a) =>
        a.connectionId === args.connectionId
          ? { ...a, mode: args.mode as Mode, userIds: (args.userIds as string[] | undefined) ?? [] }
          : a,
      );
    if (name === "connections:disconnect") accounts = accounts.filter((a) => a.connectionId !== args.connectionId);
    if (name === "teamsAccess:setRule") {
      const f = floors[String(args.ability)];
      if (f) f[1] = args.minRole as Role;
    }
    if (name === "teams:invite") {
      waiting = [
        {
          inviteId: `i${waiting.length + 2}`,
          email: String(args.email),
          role: "member",
          expiresAt: Date.now() + 14 * 864e5,
        },
        ...waiting,
      ];
    }
    fake.update();
    return { notified: true, teamId: "t1" };
  };

  return (
    <ConvexProvider client={fake.client}>
      <TeamsProvider>
        <DialogHost />
        {params.get("view") === "home" ? (
          <main className="home">
            <div className="home-top">
              <TeamInviteCards invites={incoming as never} />
              <JoinRequestCards requests={asking.map((r) => ({ ...r, teamName: "Northwind sales" })) as never} />
              <div className="home-greeting">
                <h1 className="home-title">Good morning, Ash</h1>
                <p className="lead">Say what needs doing.</p>
              </div>
            </div>
            <div className="home-composer" />
          </main>
        ) : params.get("view") === "page" ? (
          <div className="stage" style={{ height: "100vh" }}>
            <TeamArea tab={(params.get("tab") as TeamTab | null) ?? undefined} />
          </div>
        ) : (
          <Settings
            section={(params.get("section") as "team" | "shared" | null) ?? "team"}
            accountId={params.get("account") ?? undefined}
            activityTeamId={params.has("activity") ? "t1" : undefined}
          />
        )}
      </TeamsProvider>
    </ConvexProvider>
  );
}

import { ConvexProvider } from "../backend/react";
import { getFunctionName } from "../backend/server";
import { setContactsOn } from "../contacts-flag";
import { fakeConvex } from "../data/fake-convex";
import { DialogHost } from "../dialogs";
import { Settings } from "../settings";
import { applyTheme } from "../team-settings-model";
import "../settings-modal.css";
import "../team.css";

// ?mock=contacts&state=full|empty|asked (&theme=light|dark): the Contacts page and the notices over a stand-in for the backend, so
// the real screens can be looked at with no sign-in.

type Level = "ask" | "auto" | "off";
const NOW = Date.now();

export function ContactsMock({ params }: { params: URLSearchParams }) {
  const theme = params.get("theme");
  if (theme === "light" || theme === "dark") applyTheme(theme);
  const state = params.get("state") ?? "full";
  const full = state === "full";
  const perms = (a: Level, w: Level, g: Level, t: "ask" | "off" = "ask") => ({
    availability: a,
    work: w,
    general: g,
    tasks: t,
  });
  let contacts = full
    ? [
        {
          _id: "c1",
          name: "Henry Cole",
          email: "henry@acme.example",
          state: "connected",
          permissions: perms("auto", "ask", "off"),
          createdAt: NOW - 9 * 864e5,
        },
        {
          _id: "c2",
          name: "Priya Raman",
          email: "priya@acme.example",
          state: "connected",
          permissions: perms("ask", "ask", "ask", "off"),
          createdAt: NOW - 3 * 864e5,
        },
        { _id: "c3", name: "Mina Okafor", email: "mina@acme.example", state: "pending_out", createdAt: NOW - 864e5 },
        { _id: "c4", name: "Sam Lund", email: "sam@acme.example", state: "declined", createdAt: NOW - 2 * 864e5 },
        { _id: "c5", name: "Eli Lourens", email: "eli@acme.example", state: "pending_in", createdAt: NOW - 3600e3 },
      ]
    : [];
  let questions = full
    ? [
        {
          _id: "t1",
          from: "Priya Raman",
          question: "Pull the three newest Northwind emails together into one short note I can use on Friday's call.",
          category: "general",
          declaredCategory: "general",
          kind: "task",
          status: "offered",
          draft: "",
          steersLeft: 3,
          createdAt: NOW - 1200e3,
        },
        {
          _id: "q1",
          from: "Henry Cole",
          question: "Is Ash free on Thursday afternoon? I want to book the review with Northwind.",
          category: "availability",
          declaredCategory: "availability",
          kind: "ask",
          status: "needs_approval",
          draft: "Ash is free on Thursday from 2pm to 5pm.",
          steersLeft: 3,
          createdAt: NOW - 600e3,
        },
        {
          _id: "q2",
          from: "Priya Raman",
          question: "Which day works best for the Northwind kickoff?",
          category: "availability",
          declaredCategory: "availability",
          kind: "ask",
          status: "needs_approval",
          draft: "Tuesday works best for Ash.",
          steersLeft: 3,
          createdAt: NOW - 300e3,
          huddleOthers: 2,
          shareNote:
            "Also send this answer to the other 2 people who were asked. They'll see it exactly as written here. Once it's sent it can't be taken back.",
          sharedWithYou: [{ from: "Henry Cole", text: "Wednesday is best for me." }],
        },
      ]
    : [];
  const asked =
    full || state === "asked"
      ? [
          {
            _id: "r1",
            to: "Priya Raman",
            category: "work",
            kind: "ask",
            question: "Where are we on the Northwind proposal?",
            status: "answered",
            answer: "The proposal went out on Monday. Northwind has until Friday to reply.",
            createdAt: NOW - 5 * 3600e3,
            answeredAt: NOW - 4 * 3600e3,
          },
          {
            _id: "r2",
            to: "Henry Cole",
            category: "general",
            kind: "ask",
            question: "Who owns the pricing page?",
            status: "refused",
            answer: "Henry Cole chose not to answer.",
            createdAt: NOW - 2 * 864e5,
          },
        ]
      : [];
  const received = full
    ? [
        {
          _id: "q0",
          from: "Priya Raman",
          question: "When is Ash around next week?",
          category: "availability",
          declaredCategory: "availability",
          kind: "ask",
          status: "delivered",
          draft: "",
          steersLeft: 3,
          createdAt: NOW - 864e5,
          auto: true,
          sent: "Ash is free Monday and Tuesday morning.",
        },
      ]
    : [];
  let offers = full ? [{ _id: "o1", teamName: "Northwind Sales", names: ["Mina Okafor", "Sam Lund", "Jo Ellis"] }] : [];
  let handoffs = full
    ? [
        {
          _id: "h1",
          from: "Priya's travel assistant",
          address: "assistant@travel.example.com",
          text: "Please find two flights from London to Berlin on Thursday morning and send the options.",
          createdAt: NOW - 900e3,
        },
      ]
    : [];
  let senders = full ? [{ _id: "s1", address: "assistant@travel.example.com", label: "Priya's travel assistant" }] : [];
  let acceptHandoffs = full;
  let cardEnabled = full;
  const waitingContacts = () => contacts.filter((c) => c.state === "pending_in");
  setContactsOn(state !== "off");
  const fake = fakeConvex({
    "a2a:contacts": () => contacts,
    "a2a:pending": () => ({ requests: waitingContacts(), questions }),
    "a2a:requests": () => asked,
    "a2a:inbox": () => received,
    "a2a:offers": () => offers,
    "a2aHandoff:handoffs": () => handoffs,
    "a2aHandoff:settings": () => ({ acceptHandoffs, cardEnabled }),
    "a2aHandoff:senders": () => senders,
    "a2aHandoff:cardAddress": () => (cardEnabled ? { handle: "3f9c1a7e5b2d4086a1c3e5f7092b4d68" } : null),
  });
  (fake.client as unknown as { mutation: unknown }).mutation = async (ref: never, args: Record<string, unknown>) => {
    const name = getFunctionName(ref);
    if (name === "a2a:accept")
      contacts = contacts.map((c) =>
        c._id === args.contactId ? { ...c, state: "connected", permissions: perms("ask", "ask", "ask") } : c,
      );
    if (name === "a2a:reject" || name === "a2a:withdraw" || name === "a2a:remove")
      contacts = contacts.filter((c) => c._id !== args.contactId);
    if (name === "a2a:setPermission")
      contacts = contacts.map((c) =>
        c._id === args.contactId && c.permissions
          ? { ...c, permissions: { ...c.permissions, [String(args.category)]: args.level as Level } }
          : c,
      ) as typeof contacts;
    if (["a2a:approve", "a2a:editAndApprove", "a2a:refuse", "a2a:steer"].includes(name))
      questions = questions.filter((q) => q._id !== args.inboxId);
    if (name === "a2a:rejectAll") questions = [];
    if (name === "a2a:acceptTask" || name === "a2a:dismissTask")
      questions = questions.filter((q) => q._id !== args.inboxId);
    if (name === "a2a:acceptOffer" || name === "a2a:dismissOffer")
      offers = offers.filter((o) => o._id !== args.offerId);
    if (name === "a2aHandoff:acceptHandoff" || name === "a2aHandoff:dismissHandoff")
      handoffs = handoffs.filter((h) => h._id !== args.handoffId);
    if (name === "a2aHandoff:setAcceptHandoffs") {
      acceptHandoffs = args.on === true;
      if (!acceptHandoffs) handoffs = [];
    }
    if (name === "a2aHandoff:setCard") cardEnabled = args.on === true;
    if (name === "a2aHandoff:allowSender")
      senders = [
        ...senders,
        {
          _id: `s${senders.length + 2}`,
          address: String(args.address),
          label: String(args.label) || String(args.address),
        },
      ];
    if (name === "a2aHandoff:removeSender") senders = senders.filter((x) => x._id !== args.senderId);
    fake.update();
    if (name === "a2aHandoff:acceptHandoff") return "started";
    return { message: "If that person uses Pemblo, they'll see your request." };
  };
  return (
    <ConvexProvider client={fake.client}>
      <DialogHost />
      <Settings section="contacts" />
    </ConvexProvider>
  );
}

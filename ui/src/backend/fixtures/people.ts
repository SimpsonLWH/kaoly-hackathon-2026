// The person using the app, their Pemble, and the people around them. Everything on screen is made up.

export const OWNER = {
  _id: "user_ash",
  name: "Ash Thapa",
  email: "ash@northgate.studio",
  image: null,
  createdAt: Date.parse("2026-09-02T09:12:00Z"),
};

export const AGENT = { name: "Pip", callName: "Ash" };

export type Person = {
  _id: string;
  userId: string;
  name: string;
  email: string;
  role: "owner" | "admin" | "member";
  title: string;
  initials: string;
};

export const TEAMMATES: Person[] = [
  {
    _id: "member_ash",
    userId: "user_ash",
    name: "Ash Thapa",
    email: "ash@northgate.studio",
    role: "owner",
    title: "Founder",
    initials: "AT",
  },
  {
    _id: "member_rowan",
    userId: "user_rowan",
    name: "Rowan Diaz",
    email: "rowan@northgate.studio",
    role: "admin",
    title: "Design lead",
    initials: "RD",
  },
  {
    _id: "member_imani",
    userId: "user_imani",
    name: "Imani Okafor",
    email: "imani@northgate.studio",
    role: "member",
    title: "Engineer",
    initials: "IO",
  },
  {
    _id: "member_teo",
    userId: "user_teo",
    name: "Teo Lindqvist",
    email: "teo@northgate.studio",
    role: "member",
    title: "Operations",
    initials: "TL",
  },
];

export const CONTACTS = [
  { _id: "contact_mara", name: "Mara Velez", email: "mara@fieldnotes.co", relationship: "Client", initials: "MV" },
  { _id: "contact_jonas", name: "Jonas Brandt", email: "jonas@brandt.law", relationship: "Lawyer", initials: "JB" },
  { _id: "contact_sana", name: "Sana Qureshi", email: "sana@orbitpay.com", relationship: "Supplier", initials: "SQ" },
  { _id: "contact_dad", name: "Bikash Thapa", email: "bikash@gmail.com", relationship: "Family", initials: "BT" },
];

export const TEAM = {
  _id: "team_northgate",
  name: "Northgate Studio",
  slug: "northgate",
  memberCount: TEAMMATES.length,
  plan: "Team",
  createdAt: Date.parse("2026-09-04T10:00:00Z"),
};

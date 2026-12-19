// The person using the app, their AI employee, and the people around them. Everything on screen is made up.

export const OWNER = {
  _id: "user_ash",
  name: "Ash Thapa",
  email: "ash@brevane.fr",
  image: null,
  createdAt: Date.parse("2026-09-02T09:12:00Z"),
};

export const AGENT = { name: "Tom", callName: "Ash" };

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
    email: "ash@brevane.fr",
    role: "owner",
    title: "Founder",
    initials: "AT",
  },
  {
    _id: "member_rowan",
    userId: "user_rowan",
    name: "Lina Poirier",
    email: "lina.poirier@brevane.fr",
    role: "admin",
    title: "Finance director",
    initials: "LP",
  },
  {
    _id: "member_imani",
    userId: "user_imani",
    name: "Julie Laine",
    email: "julie.laine@brevane.fr",
    role: "member",
    title: "Operations director",
    initials: "JL",
  },
  {
    _id: "member_teo",
    userId: "user_teo",
    name: "Mélanie François",
    email: "melanie.francois@brevane.fr",
    role: "member",
    title: "Dispatch planner, Lyon",
    initials: "MF",
  },
];

export const CONTACTS = [
  { _id: "contact_mara", name: "Boulangerie du Marché", email: "contact@boulangerie-du-marche.fr", relationship: "Client", initials: "BM" },
  { _id: "contact_sana", name: "Froid Pièces Service", email: "commandes@froid-pieces.fr", relationship: "Supplier", initials: "FP" },
]

export const TEAM = {
  _id: "team_northgate",
  name: "Brévane",
  slug: "northgate",
  memberCount: TEAMMATES.length,
  plan: "Team",
  createdAt: Date.parse("2026-09-04T10:00:00Z"),
};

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
    title: "Owner",
    initials: "AT",
  },
  {
    _id: "member_rowan",
    userId: "user_rowan",
    name: "Julie Laine",
    email: "julie@brevane.fr",
    role: "admin",
    title: "Directeur des opérations",
    initials: "JL",
  },
  {
    _id: "member_imani",
    userId: "user_imani",
    name: "Lina Poirier",
    email: "lina@brevane.fr",
    role: "member",
    title: "Directeur administratif et financier",
    initials: "LP",
  },
  {
    _id: "member_teo",
    userId: "user_teo",
    name: "Rachid Masson",
    email: "rachid@brevane.fr",
    role: "member",
    title: "Responsable agence",
    initials: "RM",
  },
];

export const CONTACTS = [
  { _id: "contact_mara", name: "Mara Velez", email: "mara@fieldnotes.co", relationship: "Client", initials: "MV" },
  { _id: "contact_jonas", name: "Jonas Lefèvre", email: "jonas@lefevre-avocats.fr", relationship: "Lawyer", initials: "JB" },
  { _id: "contact_sana", name: "Sana Qureshi", email: "sana@orbitpay.com", relationship: "Supplier", initials: "SQ" },
  { _id: "contact_dad", name: "Bikash Thapa", email: "bikash@gmail.com", relationship: "Family", initials: "BT" },
];

export const TEAM = {
  _id: "team_northgate",
  name: "Brévane",
  slug: "northgate",
  memberCount: TEAMMATES.length,
  plan: "Team",
  createdAt: Date.parse("2026-09-04T10:00:00Z"),
};

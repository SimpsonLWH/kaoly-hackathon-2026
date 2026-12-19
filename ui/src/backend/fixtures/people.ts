// The person using the app, their AI employee, and the people around them. Everything on screen is made up.

export const OWNER = {
  _id: "user_ash",
  name: "Ash Thapa",
  email: "ash@brevane.fr",
  image: null,
  createdAt: Date.parse("2026-09-02T09:12:00Z"),
};

export const AGENT = { name: "Brévane AI team", callName: "Ash" };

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
    name: "Operations director",
    email: "operations@brevane.fr",
    role: "admin",
    title: "Operations",
    initials: "OD",
  },
  {
    _id: "member_imani",
    userId: "user_imani",
    name: "CFO",
    email: "daf@brevane.fr",
    role: "member",
    title: "Finance",
    initials: "CF",
  },
  {
    _id: "member_teo",
    userId: "user_teo",
    name: "Lyon branch director",
    email: "lyon@brevane.fr",
    role: "member",
    title: "Lyon branch",
    initials: "LB",
  },
];

export const CONTACTS = [
  { _id: "contact_mara", name: "Bakery customer, Paris 11e", email: "contact@bakery-paris11.fr", relationship: "Client", initials: "BC" },
  { _id: "contact_jonas", name: "Safeguard administrator", email: "administrateur@sauvegarde.fr", relationship: "Administrator", initials: "SA" },
  { _id: "contact_sana", name: "Parts wholesaler", email: "orders@parts-wholesaler.fr", relationship: "Supplier", initials: "PW" },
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

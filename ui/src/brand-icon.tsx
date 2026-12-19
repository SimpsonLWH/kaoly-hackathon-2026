import {
  siAirtable,
  siApple,
  siAsana,
  siBox,
  siBrex,
  siCalendly,
  siClickup,
  siCoda,
  siCursor,
  siDropbox,
  siFathom,
  siGithub,
  siGitlab,
  siGmail,
  siGoogle,
  siGoogleanalytics,
  siGooglecalendar,
  siGoogledocs,
  siGoogledrive,
  siGooglemeet,
  siGooglesheets,
  siHubspot,
  siImessage,
  siIntercom,
  siJira,
  siLinear,
  siNotion,
  siPosthog,
  siQuickbooks,
  siSentry,
  siStripe,
  siSupabase,
  siTelegram,
  siTodoist,
  siWhatsapp,
  siX,
  siXero,
  siYoutube,
  siZoom,
} from "simple-icons";
import "./brand-icon.css";

// The real marks of the apps Split talks to. Paths come from Simple Icons (npm `simple-icons`, CC0,
// each brand's own SVG), imported one by one so the bundle carries only these. Simple Icons dropped
// Slack, LinkedIn, Microsoft Outlook and Salesforce at those brands' request; their paths below are the
// last Simple Icons release that had them (9.21.0, still CC0). Google Contacts was never in it, so its
// mark is drawn after Google's own (a blue person). Colour mode adds Google's four-colour G, Drive's
// triangle and Slack's four colours, as each brand draws its full-colour logo.
//
// Brands Simple Icons doesn't have are the official symbol files in web/public/apps/ (from each brand's
// press kit, downloaded once, no hot-linking). They are shown as <img> at the same size as the rest.
//
// Colours are tokens in brand-icon.css (`--brand-<id>`). Marks that are black (Apple, GitHub, Notion,
// X, Cursor and others) switch to the brand's white variant in dark mode there, so none disappear.
// The file marks that are black are inverted in dark mode (the `brand-invert` class).

const SLACK_PARTS = [
  // Bottom left, red.
  "M5.042 15.165a2.528 2.528 0 0 1-2.52 2.523A2.528 2.528 0 0 1 0 15.165a2.527 2.527 0 0 1 2.522-2.52h2.52v2.52zM6.313 15.165a2.527 2.527 0 0 1 2.521-2.52 2.527 2.527 0 0 1 2.521 2.52v6.313A2.528 2.528 0 0 1 8.834 24a2.528 2.528 0 0 1-2.521-2.522v-6.313z",
  // Top left, blue.
  "M8.834 5.042a2.528 2.528 0 0 1-2.521-2.52A2.528 2.528 0 0 1 8.834 0a2.528 2.528 0 0 1 2.521 2.522v2.52H8.834zM8.834 6.313a2.528 2.528 0 0 1 2.521 2.521 2.528 2.528 0 0 1-2.521 2.521H2.522A2.528 2.528 0 0 1 0 8.834a2.528 2.528 0 0 1 2.522-2.521h6.312z",
  // Top right, green.
  "M18.956 8.834a2.528 2.528 0 0 1 2.522-2.521A2.528 2.528 0 0 1 24 8.834a2.528 2.528 0 0 1-2.522 2.521h-2.522V8.834zM17.688 8.834a2.528 2.528 0 0 1-2.523 2.521 2.527 2.527 0 0 1-2.52-2.521V2.522A2.527 2.527 0 0 1 15.165 0a2.528 2.528 0 0 1 2.523 2.522v6.312z",
  // Bottom right, yellow.
  "M15.165 18.956a2.528 2.528 0 0 1 2.523 2.522A2.528 2.528 0 0 1 15.165 24a2.527 2.527 0 0 1-2.52-2.522v-2.522h2.52zM15.165 17.688a2.527 2.527 0 0 1-2.52-2.523 2.526 2.526 0 0 1 2.52-2.52h6.313A2.527 2.527 0 0 1 24 15.165a2.528 2.528 0 0 1-2.522 2.523h-6.313z",
] as const;

const LINKEDIN =
  "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z";
const OUTLOOK =
  "M7.88 12.04q0 .45-.11.87-.1.41-.33.74-.22.33-.58.52-.37.2-.87.2t-.85-.2q-.35-.21-.57-.55-.22-.33-.33-.75-.1-.42-.1-.86t.1-.87q.1-.43.34-.76.22-.34.59-.54.36-.2.87-.2t.86.2q.35.21.57.55.22.34.31.77.1.43.1.88zM24 12v9.38q0 .46-.33.8-.33.32-.8.32H7.13q-.46 0-.8-.33-.32-.33-.32-.8V18H1q-.41 0-.7-.3-.3-.29-.3-.7V7q0-.41.3-.7Q.58 6 1 6h6.5V2.55q0-.44.3-.75.3-.3.75-.3h12.9q.44 0 .75.3.3.3.3.75V10.85l1.24.72h.01q.1.07.18.18.07.12.07.25zm-6-8.25v3h3v-3zm0 4.5v3h3v-3zm0 4.5v1.83l3.05-1.83zm-5.25-9v3h3.75v-3zm0 4.5v3h3.75v-3zm0 4.5v2.03l2.41 1.5 1.34-.8v-2.73zM9 3.75V6h2l.13.01.12.04v-2.3zM5.98 15.98q.9 0 1.6-.3.7-.32 1.19-.86.48-.55.73-1.28.25-.74.25-1.61 0-.83-.25-1.55-.24-.71-.71-1.24t-1.15-.83q-.68-.3-1.55-.3-.92 0-1.64.3-.71.3-1.2.85-.5.54-.75 1.3-.25.74-.25 1.63 0 .85.26 1.56.26.72.74 1.23.48.52 1.17.81.69.3 1.56.3zM7.5 21h12.39L12 16.08V17q0 .41-.3.7-.29.3-.7.3H7.5zm15-.13v-7.24l-5.9 3.54Z";
const SALESFORCE =
  "M10.006 5.415a4.195 4.195 0 013.045-1.306c1.56 0 2.954.9 3.69 2.205.63-.3 1.35-.45 2.1-.45 2.85 0 5.159 2.34 5.159 5.22s-2.31 5.22-5.176 5.22c-.345 0-.69-.044-1.02-.104a3.75 3.75 0 01-3.3 1.95c-.6 0-1.155-.15-1.65-.375A4.314 4.314 0 018.88 20.4a4.302 4.302 0 01-4.05-2.82c-.27.062-.54.076-.825.076-2.204 0-4.005-1.8-4.005-4.05 0-1.5.811-2.805 2.01-3.51-.255-.57-.39-1.2-.39-1.846 0-2.58 2.1-4.65 4.65-4.65 1.53 0 2.85.705 3.72 1.8";
const CONTACTS_HEAD = "M12 2.5a4.75 4.75 0 1 1 0 9.5 4.75 4.75 0 0 1 0-9.5z";
const CONTACTS_BODY =
  "M3.5 20.25c0-3.9 3.8-6.25 8.5-6.25s8.5 2.35 8.5 6.25v.5A1.25 1.25 0 0 1 19.25 22H4.75a1.25 1.25 0 0 1-1.25-1.25z";

/** One painted part of a full-colour mark: its path and the colour token suffix it fills with. */
interface Part {
  d: string;
  tone: string;
}

interface Mark {
  title: string;
  /** The one-colour mark, on a 24 grid. Absent for a file mark. */
  path?: string;
  /** The full-colour logo, where the brand has one; otherwise colour mode fills `path` with the brand colour. */
  color?: { viewBox: string; parts: Part[] };
  /** The brand's own symbol file in web/public/apps/. `invert`: a black mark, shown white in dark mode. */
  file?: { src: string; invert: boolean };
}

const one = (icon: { title: string; path: string }): Mark => ({ title: icon.title, path: icon.path });
// An official symbol file from the brand's press kit, saved under web/public/apps/<slug>.svg.
const fileMark = (title: string, slug: string, invert = false): Mark => ({
  title,
  file: { src: `/apps/${slug}.svg`, invert },
});

const MARKS = {
  whatsapp: one(siWhatsapp),
  telegram: one(siTelegram),
  imessage: one(siImessage),
  slack: {
    title: "Slack",
    path: SLACK_PARTS.join(""),
    color: {
      viewBox: "0 0 24 24",
      parts: SLACK_PARTS.map((d, i) => ({ d, tone: (["red", "blue", "green", "yellow"] as const)[i] as Part["tone"] })),
    },
  },
  apple: one(siApple),
  google: {
    title: "Google",
    path: siGoogle.path,
    color: {
      viewBox: "0 0 48 48",
      parts: [
        {
          tone: "red",
          d: "M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z",
        },
        {
          tone: "blue",
          d: "M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z",
        },
        {
          tone: "yellow",
          d: "M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z",
        },
        {
          tone: "green",
          d: "M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z",
        },
      ],
    },
  },
  gmail: one(siGmail),
  "google-calendar": one(siGooglecalendar),
  "google-sheets": one(siGooglesheets),
  "google-drive": {
    title: "Google Drive",
    path: siGoogledrive.path,
    color: {
      viewBox: "0 0 87.3 78",
      parts: [
        { tone: "blue-dark", d: "m6.6 66.85 3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3l13.75-23.8h-27.5c0 1.55.4 3.1 1.2 4.5z" },
        { tone: "green", d: "m43.65 25-13.75-23.8c-1.35.8-2.5 1.9-3.3 3.3l-25.4 44a9.06 9.06 0 0 0 -1.2 4.5h27.5z" },
        {
          tone: "red",
          d: "m73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5h-27.502l5.852 11.5z",
        },
        { tone: "green-dark", d: "m43.65 25 13.75-23.8c-1.35-.8-2.9-1.2-4.5-1.2h-18.5c-1.6 0-3.15.45-4.5 1.2z" },
        { tone: "blue", d: "m59.8 53h-32.3l-13.75 23.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2z" },
        {
          tone: "yellow",
          d: "m73.4 26.5-12.7-22c-.8-1.4-1.95-2.5-3.3-3.3l-13.75 23.8 16.15 28h27.45c0-1.55-.4-3.1-1.2-4.5z",
        },
      ],
    },
  },
  "google-contacts": {
    title: "Google Contacts",
    path: CONTACTS_HEAD + CONTACTS_BODY,
    color: {
      viewBox: "0 0 24 24",
      parts: [
        { tone: "head", d: CONTACTS_HEAD },
        { tone: "body", d: CONTACTS_BODY },
      ],
    },
  },
  "google-analytics": one(siGoogleanalytics),
  "google-meet": one(siGooglemeet),
  notion: one(siNotion),
  github: one(siGithub),
  gitlab: one(siGitlab),
  dropbox: one(siDropbox),
  linkedin: { title: "LinkedIn", path: LINKEDIN },
  outlook: { title: "Microsoft Outlook", path: OUTLOOK },
  salesforce: { title: "Salesforce", path: SALESFORCE },
  x: one(siX),
  zoom: one(siZoom),
  youtube: one(siYoutube),
  airtable: one(siAirtable),
  asana: one(siAsana),
  box: one(siBox),
  brex: one(siBrex),
  calcom: fileMark("Cal.com", "calcom", true),
  "google-docs": one(siGoogledocs),
  todoist: one(siTodoist),
  monday: fileMark("Monday.com", "monday"),
  front: fileMark("Front", "front"),
  fireflies: fileMark("Fireflies", "fireflies"),
  affinity: fileMark("Affinity", "affinity", true),
  gong: fileMark("Gong", "gong"),
  ramp: fileMark("Ramp", "ramp", true),
  attio: fileMark("Attio", "attio", true),
  lemlist: fileMark("Lemlist", "lemlist"),
  plaid: fileMark("Plaid", "plaid", true),
  calendly: one(siCalendly),
  clickup: one(siClickup),
  coda: one(siCoda),
  cursor: one(siCursor),
  fathom: one(siFathom),
  hubspot: one(siHubspot),
  intercom: one(siIntercom),
  jira: one(siJira),
  linear: one(siLinear),
  posthog: one(siPosthog),
  quickbooks: one(siQuickbooks),
  sentry: one(siSentry),
  stripe: one(siStripe),
  supabase: one(siSupabase),
  xero: one(siXero),
} satisfies Record<string, Mark>;

export type BrandName = keyof typeof MARKS;
export const BRAND_NAMES = Object.keys(MARKS) as BrandName[];

// Other spellings of the same app: connector slugs (`google_calendar`, the catalog's
// `microsoft-outlook`), thread channels and display names. Keys are lowercase letters and digits only.
const ALIASES: Record<string, BrandName> = {
  googlecalendar: "google-calendar",
  googledrive: "google-drive",
  googlecontacts: "google-contacts",
  googleanalytics: "google-analytics",
  googlemeet: "google-meet",
  microsoftoutlook: "outlook",
  link: "plaid",
  outlookcom: "outlook",
  textmessaging: "imessage",
  sms: "imessage",
  slackpersona: "slack",
  slackbot: "slack",
  twitter: "x",
  caldotcom: "calcom",
  quickbooksonline: "quickbooks",
  supabasemanagementapi: "supabase",
  youtubeanalytics: "youtube",
  youtubedataapi: "youtube",
  zoomadmin: "zoom",
};

/** The brand an app slug or name stands for, or null when Split has no mark for it. */
export function brandFor(slugOrName: string | null | undefined): BrandName | null {
  const key = (slugOrName ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!key) return null;
  if (ALIASES[key]) return ALIASES[key];
  const direct = BRAND_NAMES.find((b) => b.replace(/-/g, "") === key);
  return direct ?? null;
}

/**
 * A brand's mark at `size` px. `color` paints it in the brand's colours (tokens in brand-icon.css);
 * `mono` fills it with currentColor, for quiet grey rows like the Settings Apps pin.
 */
export function BrandIcon({
  name,
  size = 20,
  mode = "color",
  className,
}: {
  name: BrandName;
  size?: number;
  mode?: "color" | "mono";
  className?: string;
}) {
  const mark: Mark = MARKS[name];
  const cls = `brand-icon${mode === "color" ? ` brand-${name}` : ""}${className ? ` ${className}` : ""}`;
  if (mark.file) {
    // The file is the brand's own colours; mono greys it, and a black mark is inverted in dark mode.
    const fileCls = `${cls} brand-file${mode === "mono" ? " brand-file-mono" : ""}${mark.file.invert ? " brand-invert" : ""}`;
    return (
      <img
        className={fileCls}
        src={mark.file.src}
        width={size}
        height={size}
        alt=""
        aria-hidden="true"
        draggable={false}
      />
    );
  }
  if (mode === "color" && mark.color) {
    return (
      <svg className={cls} width={size} height={size} viewBox={mark.color.viewBox} aria-hidden="true" focusable="false">
        {mark.color.parts.map((p) => (
          <path key={p.d} d={p.d} style={{ fill: `var(--brand-${name}-${p.tone})` }} />
        ))}
      </svg>
    );
  }
  return (
    <svg
      className={cls}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      fill="currentColor"
    >
      <path d={mark.path} />
    </svg>
  );
}

/** An app's mark in a tile: its brand mark when Split has one, else the first letter of its name. */
export function AppMark({
  slug,
  name,
  size = 20,
  mode = "color",
}: {
  slug?: string | null;
  name: string;
  size?: number;
  mode?: "color" | "mono";
}) {
  const brand = brandFor(slug) ?? brandFor(name);
  if (brand) return <BrandIcon name={brand} size={size} mode={mode} />;
  return (
    <span className="brand-letter" style={{ fontSize: Math.round(size * 0.7) }} aria-hidden="true">
      {name.trim().slice(0, 1).toUpperCase()}
    </span>
  );
}

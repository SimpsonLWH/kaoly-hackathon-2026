// The web app's line icons: one module, one style. 24 grid, round caps, 1.75 stroke, drawn as SVG
// paths and rendered 16 to 20px. Every icon in the web app comes from here (the owner's own set
// replaces these paths later; names are listed in web/src/ICONS.md). No dot-matrix icons here.

const PATHS = {
  house: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  bulb: "M9.5 18h5M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z",
  bolt: "M13 2 4.5 14H11l-1 8 8.5-12H12z",
  book: "M4 4.5A2.5 2.5 0 0 1 6.5 2H20v15H6.5A2.5 2.5 0 0 0 4 19.5v0M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5",
  briefcase: "M3 7h18v12H3zM9 7V5h6v2M3 12h18",
  books: "M4 3h4v18H4zM10 3h4v18h-4zM16.5 4.5l3.8 1-3.6 13.5-3.8-1z",
  search: "M11 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM20 20l-4.2-4.2",
  pageList: "M5 7h14M5 12h8M5 17h11",
  checklist: "M10 6.5h10M10 12h10M10 17.5h10M3.5 6.5l1.6 1.6L8 5.5M3.5 12l1.6 1.6L8 11M3.5 17.5l1.6 1.6L8 16.5",
  sun: "M12 7.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4",
  inbox: "M3 13.5 5.5 5h13L21 13.5V19a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM3 13.5h5l1.5 2.5h5l1.5-2.5h5",
  gift: "M3 9h18v4H3zM5 13h14v8H5zM12 9v12M12 9C10 5 6 5 6 7s3 2 6 2zM12 9c2-4 6-4 6-2s-3 2-6 2z",
  help: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9.2a2.6 2.6 0 1 1 3.6 2.4c-.7.3-1.1.9-1.1 1.6M12 16.8v.2",
  more: "",
  plus: "M12 5v14M5 12h14",
  chevronDown: "M6 9l6 6 6-6",
  trash: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
  play: "M7 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L8.5 4.64A1 1 0 0 0 7 5.5z",
  // The Display control (two sliders).
  sliders: "M3 7h10M17 7h4M3 17h4M11 17h10M15 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM9 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  chevronRight: "M9 6l6 6-6 6",
  close: "M6 6l12 12M18 6 6 18",
  wave: "M3 12h2M7 8v8M11 5v14M15 9v6M19 11v2",
  filterCircle: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 9.5h8M9.5 12.5h5M11 15.5h2",
  filter: "M4 6h16M7 12h10M10 18h4",
  bell: "M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0",
  pencil: "M4 20h4L19 9l-4-4L4 16zM14 6l4 4",
  loop: "M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4",
  share: "M12 3v12M7 8l5-5 5 5M5 14v5h14v-5",
  branch: "M6 4v16M6 14c0-4 12-2 12-8",
  mute: "M4 9v6h4l5 4V5L8 9zM18 9l4 6M22 9l-4 6",
  at: "M12 16a4 4 0 1 1 4-4v1.5a2 2 0 0 1-4 0M16 12a4 4 0 1 0-1.2 2.8",
  // The composer's Mention button: an @ with a full ring.
  atSign: "M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0Zm0 0v1.3a2.6 2.6 0 0 0 5.2 0V12a8.7 8.7 0 1 0-3.4 6.9",
  mail: "M3.5 6.5h17v11h-17zM3.5 7l8.5 6 8.5-6",
  tick: "M5 12.5l4.5 4.5L19 7.5",
  check: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12.5l2.5 2.5L16 9.5",
  mic: "M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3",
  sidebar: "M4 4h16v16H4zM9 4v16",
  details: "M4 4h16v16H4zM15 4v16",
  folder:
    "M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2.5h8.5A1.5 1.5 0 0 1 21 9v9.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z",
  settings:
    "M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM19.4 13.5l1.6 1.2-1.6 2.8-2-.7a7 7 0 0 1-1.6.9l-.3 2.1h-3.2l-.3-2.1a7 7 0 0 1-1.6-.9l-2 .7-1.6-2.8 1.6-1.2a7 7 0 0 1 0-1.8L4.4 10.5l1.6-2.8 2 .7a7 7 0 0 1 1.6-.9l.3-2.1h3.2l.3 2.1a7 7 0 0 1 1.6.9l2-.7 1.6 2.8-1.6 1.2a7 7 0 0 1 0 1.8z",
  logout: "M10 4H5v16h5M15 8l4 4-4 4M19 12H9",
  download: "M12 3v12M7 10l5 5 5-5M4 20h16",
  crown: "M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z",
  userPlus: "M10 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2.5 21a7.5 7.5 0 0 1 15 0M19 8v6M16 11h6",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
  arrowRight: "M5 12h14M13 6l6 6-6 6",
  arrowUpRight: "M7 17 17 7M8 7h9v9",
  arrowDown: "M12 5v13.5M6 13l6 6 6-6",
  arrowUp: "M12 19V5.5M6 11l6-6 6 6",
  enterKey: "M19 5v7a3 3 0 0 1-3 3H5.5M9.5 10.5 5 15l4.5 4.5",
  shiftKey: "M12 4.5 4.5 12H8.5v7h7v-7h4z",
  chat: "M4 5h16v11H9l-5 4z",
  chatRound: "M12 4a8 8 0 1 1-3.9 15L4 20l1.1-3.9A8 8 0 0 1 12 4z",
  chart: "M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3",
  // Added for the app's icon names (ui.tsx IconName); see web/src/ICONS.md.
  attach: "M21 11.5 12.5 20a5 5 0 0 1-7-7L14 4.5a3.5 3.5 0 0 1 5 5L10.5 18a2 2 0 0 1-3-3L15 7.5",
  send: "M12 19V5M5.5 11.5 12 5l6.5 6.5",
  monitor: "M3 4h18v12H3zM8 20h8M12 16v4",
  running: "M12 3a9 9 0 1 0 9 9",
  pin: "M12 17v5M9 3h6l-1 7 3 3H7l3-3z",
  alert: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 8v5M12 16v.2",
  activity: "M3 12h4l3-7 4 14 3-7h4",
  info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v6M12 7.5v.01",
  plug: "M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4",
  link: "M10 13.5a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1M14 10.5a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1",
  team: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 6.5M18.5 13.5A6.5 6.5 0 0 1 21.5 20",
  doc: "M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6",
  lock: "M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z",
  calendar: "M4 6h16v14H4zM4 10.5h16M8.5 3.5v5M15.5 3.5v5",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
  copy: "M10 9h9a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1zM15 9V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h4",
  shield: "M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6zM9 12l2 2 4-4",
  // The account menu's Help and Install Apps rows, the message bar, and the thread filters.
  smile: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8.5 14a4.5 4.5 0 0 0 7 0M9 9.5v.5M15 9.5v.5",
  bug: "M8 10a4 4 0 0 1 8 0v5a4 4 0 0 1-8 0zM12 12v7M4 13h4M16 13h4M5 8l3 2M19 8l-3 2M5 19l3-2M19 19l-3-2M9.5 6.5 8 5M14.5 6.5 16 5",
  external: "M14 4h6v6M20 4l-9 9M18 14v6H4V6h6",
  graduation: "M2 9.5 12 5l10 4.5L12 14zM6 11.5V16c3 2.2 9 2.2 12 0v-4.5M22 9.5V15",
  archive: "M3 4.5h18v4H3zM5 8.5V20h14V8.5M10 12.5h4",
  // Header icons (24 grid, stroke 2): the sidebar collapse, search in the thread, and the thread details.
  collapseSidebar:
    "M11 3H13C16.7712 3 18.6569 3 19.8284 4.17157C21 5.34315 21 7.22876 21 11V13C21 16.7712 21 18.6569 19.8284 19.8284C18.6569 21 16.7712 21 13 21H11C7.22876 21 5.34315 21 4.17157 19.8284C3 18.6569 3 16.7712 3 13V11C3 7.22876 3 5.34315 4.17157 4.17157C5.34315 3 7.22876 3 11 3Z M8.00488 16.0049L8.00488 8.00488",
  threadSearch:
    "M2.5 9H6.5 M2.5 14H6.5 M2.5 4H18.5 M18.5355 17.0355L21.5 20M20 13.5C20 10.7386 17.7614 8.5 15 8.5C12.2386 8.5 10 10.7386 10 13.5C10 16.2614 12.2386 18.5 15 18.5C17.7614 18.5 20 16.2614 20 13.5Z",
  threadDetails:
    "M2.5 12C2.5 7.52166 2.5 5.28249 3.89124 3.89124C5.28249 2.5 7.52166 2.5 12 2.5C16.4783 2.5 18.7175 2.5 20.1088 3.89124C21.5 5.28249 21.5 7.52166 21.5 12C21.5 16.4783 21.5 18.7175 20.1088 20.1088C18.7175 21.5 16.4783 21.5 12 21.5C7.52166 21.5 5.28249 21.5 3.89124 20.1088C2.5 18.7175 2.5 16.4783 2.5 12Z M12 16V12 M12.125 8.25H12M12.25 8.25C12.25 8.11193 12.1381 8 12 8C11.8619 8 11.75 8.11193 11.75 8.25C11.75 8.38807 11.8619 8.5 12 8.5C12.1381 8.5 12.25 8.38807 12.25 8.25Z",
  // The Random control in the routine "Icon & color" editor (drawn to match).
  shuffle:
    "M19.5576 4L20.4551 4.97574C20.8561 5.41165 21.0566 5.62961 20.9861 5.81481C20.9155 6 20.632 6 20.0649 6C18.7956 6 17.2771 5.79493 16.1111 6.4733C15.3903 6.89272 14.8883 7.62517 14.0392 9M3 18H4.58082C6.50873 18 7.47269 18 8.2862 17.5267C9.00708 17.1073 9.50904 16.3748 10.3582 15 M19.5576 20L20.4551 19.0243C20.8561 18.5883 21.0566 18.3704 20.9861 18.1852C20.9155 18 20.632 18 20.0649 18C18.7956 18 17.2771 18.2051 16.1111 17.5267C15.2976 17.0534 14.7629 16.1815 13.6935 14.4376L10.7038 9.5624C9.63441 7.81853 9.0997 6.9466 8.2862 6.4733C7.47269 6 6.50873 6 4.58082 6H3",
} as const;

export type GlyphName = keyof typeof PATHS;
/** Every icon name, in the order above (the routine icon editor lists them). */
export const GLYPH_NAMES = Object.keys(PATHS) as GlyphName[];

export function TIcon({
  name,
  size = 20,
  className,
  stroke = 1.75,
}: {
  name: GlyphName;
  size?: number;
  className?: string;
  stroke?: number;
}) {
  if (name === "more") {
    return (
      <svg className={className} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
        <circle cx="5" cy="12" r="1.6" />
        <circle cx="12" cy="12" r="1.6" />
        <circle cx="19" cy="12" r="1.6" />
      </svg>
    );
  }
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

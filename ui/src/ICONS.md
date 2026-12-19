# Web icons

Every icon in the web app comes from one module: `apps/web/src/glyphs.tsx`. Each icon is one SVG path
in a 24 grid, with round caps and joins, a 1.75 stroke and no fill (the "more" dots are the only fill).
Icons render at 16 to 20px. There are no dot-matrix icons in the web app. The logo is the agent's
character (`AgentLogo` in ui.tsx, from `agent-accent.ts`), not an icon.

Swap plan: the owner's icon set replaces the `PATHS` table in that file, keeping the same names.
Components that take a name: `TIcon` (glyphs.tsx) and `Icon` (ui.tsx, which maps its own names
to these, shown below).

## Icon names, and where each appears

| Name | Used for | Where |
|------|----------|-------|
| house | Threads (rail, home) | shell.tsx rail |
| bulb | For you (rail) | shell.tsx rail |
| bolt | Powers (rail) | shell.tsx rail |
| book | Wiki (rail) | shell.tsx rail |
| briefcase | Team (rail) | shell.tsx rail |
| books | Library (rail); `Icon` allJobs | shell.tsx rail, ui.tsx |
| search | Search, ⌘K | shell.tsx rail bottom; threads.tsx sidebar; job.tsx |
| link | Connected apps (More menu) | shell.tsx |
| team | Teams (More menu); people threads in search | shell.tsx; search palette |
| doc | Library documents in search | palette.tsx |
| calendar | A routine step that answers a calendar invite | routine-tools-view.tsx |
| clock | A step waiting its turn in a thread | job.tsx |
| copy | Copy the agent's email address | agent-settings.tsx |
| shuffle | Pick a random character | agent-character.tsx |
| shield | The approval default dropdown | settings.tsx |
| help | Help (rail bottom) | shell.tsx |
| more | More (rail bottom), row and thread "…" | shell.tsx; threads.tsx; thread-panel.tsx; thread-tools.tsx |
| plus | New, add to library, add participant | threads.tsx; thread-panel.tsx; thread-tools.tsx; ui.tsx newJob |
| chevronDown | New dropdown, collapsible groups; `Icon` chevron | threads.tsx; ui.tsx |
| chevronRight | Disclosure rows (Today ›, Resources ›), More submenus | shell.tsx; thread-panel.tsx |
| close | Dismiss, close dialogs; `Icon` close | thread-panel.tsx; job.tsx; job-browser.tsx; settings-parts.tsx; ui.tsx |
| wave | Talk (voice) | threads.tsx |
| filter | Thread filter button (defined, not yet placed) | threads.tsx (planned) |
| bell | Notifications (sidebar) | threads.tsx |
| pencil | Task suggestion row (defined, not yet placed) | Briefing suggestions (planned) |
| loop | Routine suggestion row | thread-panel.tsx |
| share | Share message action | thread-tools.tsx |
| branch | Branch message action | thread-tools.tsx |
| mute | Mute message action (defined, not yet placed) | Message actions (planned) |
| at | Composer @ (defined, not yet placed) | Composer (planned) |
| check | Done; the ✓ on the composer's tools | threads.tsx; thread-panel.tsx |
| mic | Microphone (defined, not yet placed) | Composer (planned) |
| sidebar | Collapse the threads sidebar; `Icon` panel | threads.tsx; job.tsx; ui.tsx |
| details | Details panel toggle | job.tsx |
| folder | Collections; move to collection | thread-panel.tsx |
| settings | Settings (More menu); `Icon` settings | shell.tsx (planned); ui.tsx |
| logout | Sign out (More menu) | shell.tsx |
| user | Profile (defined, not yet placed) | Team, people (planned) |
| arrowRight | Links ("All integrations →") (defined, not yet placed) | Powers, settings (planned) |
| chat | Chat (defined, not yet placed) | Wiki header (planned) |
| chart | Usage (defined, not yet placed) | Settings, plan (planned) |

Added for the `Icon` names in ui.tsx (`IconName`), so the app's older pieces use the same set:

| Name | `Icon` name | Used for | Where |
|------|-------------|----------|-------|
| attach | attach | Attach a file to a message | job-panel.tsx |
| send | send | Send | ui.tsx composer (planned) |
| monitor | mac | Mac app | ui.tsx (planned) |
| running | running | Task running (spinner-like ring) | ui.tsx (planned) |
| pin | pin | Pinned | ui.tsx (planned) |
| alert | needsYou | Needs your attention | ui.tsx (planned) |
| activity | activity | Activity | ui.tsx (planned) |

`(planned)` means the icon is defined and the place it belongs is in the section pages still to build.

Added for the account menu, the Help menu, the message bar and the thread filters:

| Name | Used for | Where |
|------|----------|-------|
| smile | Add reaction | thread-tools.tsx |
| copy | Copy text, Copy | thread-tools.tsx |
| bug | Share feedback, Send Feedback | shell-menus.tsx |
| external | Terms of Service, Privacy Policy | shell-menus.tsx |
| graduation | Learn Center | shell-menus.tsx |
| archive | Archived filter chip, Delete collection and archive all threads | threads.tsx |
| trash | Delete collection | threads.tsx |

## App and brand logos

Third-party marks (WhatsApp, Telegram, Slack, Google, Gmail, Drive, Notion, GitHub and the rest of the
connector catalog) are not line icons. They come from `web/src/brand-icon.tsx`: `<BrandIcon name size mode />`
draws the brand's own mark from Simple Icons (CC0), in its brand colour (`mode="color"`, tokens in
brand-icon.css) or in the current text colour (`mode="mono"`). `<AppMark slug name />` picks the mark for a
connector slug or app name, and shows the app's initial when there is no mark. `.brand-tile` is a
dark rounded app tile.

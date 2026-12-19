# Prompt: recreate the AffectUI Agent Org Chart

Source: @flohoeller, "Agent Org Chart component, people and AI agents in one org chart", 24.2 s, 2046x1850 at 60 fps: https://x.com/flohoeller/status/2125281041560564142

Public doc of the original (prop names and behaviour; the source is a Pro item and is not public): https://github.com/flohoeller/affectui/blob/main/skills/affectui/references/items/agent-org-chart.md

Everything in the fenced block below is the prompt. Copy it whole into the coding agent.

````text
TASK
Recreate the "Agent Org Chart" from the reference recording as a clean-room React 19 + TypeScript component in this repo. It is an org chart of people and AI agents: people lead teams and own agents, reporting lines connect everyone, each agent's status reads at a glance, and an agent can raise an escalation that travels up the line to the person who owns it, who can Reply or Approve.

Work from this spec and the recording. Match the look: light and dark themes, 230px cards, dot-matrix agent marks, amber escalation paths, tidy-tree connectors.

CONSTRAINTS
- React 19 + TypeScript. One component file AgentOrgChart.tsx plus one AgentOrgChart.css (plain CSS with custom properties; no Tailwind) plus an index export. No animation library, no other dependency.
- Self-contained: no network, no store. Everything from props; local state only for the open panel, the hovered card and the keyboard cursor.
- Clean-room: draw the dot-matrix marks, ports, arrowheads and small logos yourself as inline SVG or CSS. For model-maker and tool logos use small monochrome marks (Simple Icons style, 12 to 16px). Do not copy AffectUI source or brand files.
- All px below are 1x CSS px, measured from the recording at 2046x1850 (2x a 1023px-wide page).

API

export type OrgStatus = "working" | "waiting" | "idle";

export interface OrgNode {
  id: string;
  kind: "person" | "agent";
  name: string;
  parent?: string;          // missing = root
  role?: string;            // people: "Support lead"
  avatar?: string;          // people photo URL; fallback: initials circle
  model?: string;           // agents: "Haiku 4.5"
  logo?: React.ReactNode;   // agents: the model maker logo, 12px, before the model name
  tools?: { name: string; logo?: React.ReactNode }[];
  status?: OrgStatus;       // agents; default "working"
  task?: string;            // agents: current task, shown in the panel row "Now"
  color?: string;           // hex accent for the agent mark and tints
}

export interface OrgEscalation {
  id: string;
  from: string;             // agent id
  to?: string;              // person id; default = nearest person above "from"
  label?: string;           // the request sentence
}

export interface AgentOrgChartProps {
  nodes: OrgNode[];
  escalations?: OrgEscalation[];   // default []
  onApprove?: (e: OrgEscalation) => void;
  onReply?: (e: OrgEscalation) => void;
  title?: string;                   // default "Org chart"
  className?: string;
}

export function AgentOrgChart(props: AgentOrgChartProps)

DEMO DATA (use it as the test fixture; strings exact; array order = sibling order)

title: "Operations"

people
- lena   | person | Lena Hoffmann  | Operations lead  | avatar | (root)
- noah   | person | Noah Bennett   | Support lead     | avatar | parent lena
- mara   | person | Mara Lindqvist | Engineering lead | avatar | parent lena

agents
- triage      | agent | Triage      | model "Haiku 4.5"  | Claude logo  | parent noah        | working | color #0A8BFA | tools Linear, Slack, Notion
- refunds     | agent | Refunds     | model "Sonnet 4.5" | Claude logo  | parent noah        | working | color #9B35F2 | tools Stripe, Slack
- code-review | agent | Code review | model "GPT-5"      | OpenAI logo  | parent mara        | working | color #16C38D | tools GitHub, Vercel, plus one more (so the footer shows 3 tiles and "+1")
- test-runner | agent | Test runner | model "Gemini 2.5" | Gemini star  | parent code-review | working | color #E01A8F | task "Running 214 tests on PR #482" | tools GitHub, Vercel
- docs-writer | agent | Docs writer | model "Sonnet 4.5" | Claude logo  | parent code-review | idle    | color #6FCF97 | tools Notion, Figma, plus one more

Escalations to exercise the flow (pass one at a time):
- { id: "esc-refund", from: "refunds", label: "Refund €640 for order #48213?" }
- { id: "esc-flaky", from: "test-runner", label: "Mara Lindqvist – One flaky test – rerun or skip?" }

When an escalation is present, the agent's effective status is "waiting" (override its prop status); when it is removed the agent returns to its prop status. Demo wiring for onApprove: remove that escalation. After approving the refund escalation the header reads "3 people · 5/5 working" and the "1 waiting" chip is gone. After approving the test-runner escalation the same (5/5 working).

PAGE AND HEADER
- Root .aoc: font-family Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; color #0B0B0B; background transparent (the demo page is #F7F7F7 light, #1A1A1C dark).
- Inner container: max-width 980px; margin 0 auto; padding 28px 24px 64px.
- Header row: display flex; justify-content space-between; align-items center; margin-bottom 38px.
  - Left: the title as an h2: 20px, weight 600, letter-spacing -0.01em. Text "Operations".
  - Right: inline flex, align-items center, gap 14px, 15px, color #717171.
    - Only when escalation count > 0: a chip "{n} waiting" before the counts. Background #F2E5D0; color #924803; border-radius 8px; padding 4px 10px; font-size 15px; font-weight 500. (Text "1 waiting".)
    - Counts: "{people} people · {working}/{agents} working". people = count kind person; agents = count kind agent; working = agents whose effective status is working. Use a middot with spaces around it. Reflect changes live: with one escalation open it reads "3 people · 3/5 working"; at rest "3 people · 4/5 working"; after resolving "3 people · 5/5 working". "1 person" singular.

TREE AND CONNECTORS
- Build a tidy top-down tree from parent. Root = node with no parent. Children in nodes array order.
- Layout: a tidy top-down tree. Leaf columns 230px wide; cards that share a parent sit about 15px apart; centre each parent over the midpoint of its first and last child. A single child (Mara -> Code review) sits centred directly below. Agents may be parents (Code review has two agent children); treat them like any node.
- Target centres on a 1023px-wide page (measured from the recording): root 511; level 2 at 263 and 753; level 3 Triage 141, Refunds 386, Code review 753; level 4 Test runner about 636, Docs writer about 870. A tidy tree that centres parents over their children lands on these; the big gap between the Noah subtree and the Mara subtree comes from that centring.
- Level gap: about 30px from the bottom of a parent card to the top of a child card (measured 26 to 50px). Cards are 230px wide; person card ~100px tall; agent card ~105px tall.
- Connector layer: one absolutely positioned SVG behind the cards, pointer-events none, overflow visible.
  - A node with children has a port at its bottom centre: a 10px circle, fill #FDFDFD, stroke #C8C8C8, stroke-width 1.5. (Dark: fill #252527, stroke #3A3A3D.)
  - Path from the bottom of the port: straight down 14px; a horizontal rail at that height spanning the first to last child centre; then down into each child's top centre, ending in a small filled triangle arrowhead (about 7x8) pointing down, tip on the child card's top edge. Rounded elbows (radius 10). Stroke 1.5px #C9C9C9. Single-child links are a straight vertical line to the arrowhead.
  - Compute the paths from measured card boxes (useLayoutEffect + ResizeObserver), not from guesses. Redraw on resize and when nodes/status change. Panels never move cards.
- Hover or focus chain: the path from the active card up to the root turns #2E2E2E; every non-chain card fades to opacity .55 and its lines stay light. The hovered card lifts translateY(-2px) with a deeper shadow (150ms ease).
- Escalation path: from the waiting agent up to its owner person, every connector segment on that path (including through an intermediate agent, e.g. Test runner -> Code review -> Mara) is #D27D06 with amber arrowheads; ports on that path have an amber stroke while the escalation is open. Also draw the root-to-owner chain in #2E2E2E (as in the recording).

CARD: PERSON
- Card: width 230px; border-radius 16px; border 1px solid #E6E6E6; background #FDFDFD; box-shadow 0 1px 2px rgba(0,0,0,.04); position relative.
- Main row: flex; align-items center; gap 12px; padding 12px 12px 10px. The white main area has rounded bottom corners (12px) so it sits over the footer band.
- Avatar: 44px circle, object-fit cover. Fallback without avatar: 44px circle with initials, #E8E8E8.
- Name: 17px / 600 / line-height 1.25. Sub: 15px / 400 / #717171.
- Footer band: background #F0F0F0; padding 8px 12px; min-height 36px; border-radius 0 0 16px 16px; display flex; align-items center; gap 6px; font-size 14px; color #555.
  - "Leads N people" (Lena): up to two overlapping 20px round avatars of the reports (children of the person, in order); 2px ring in the band colour; second avatar margin-left -8px; then "Leads 2 people".
  - "Owns N agents" (Noah, Mara): up to three 18x18 mini glyph tiles (radius 5, accent-tinted) then "Owns 2 agents" / "Owns 3 agents".
  - Singular: "1 person" / "1 agent". No children: leave the band empty.

CARD: AGENT
- Same shell. Top main gets a soft accent wash: linear-gradient(120deg, color-mix(in srgb, var(--accent) 10%, #FDFDFD), #FDFDFD 60%); border colour color-mix(in srgb, var(--accent) 30%, #E6E6E6).
- Mark tile left: 44x44, border-radius 12px, background color-mix(in srgb, var(--accent) 12%, #fff) (samples: #DFF2FD blue, #F0E5FB violet, #E1F6F2 mint, #F9E2F0 pink, #E9F9EF green), 1px border at 30% accent.
- Glyph: a dot-matrix mark on a 3x3 grid, 5 to 8 small rounded squares (~7px, radius 2) in the accent colour. Give each agent a different arrangement (the recording shows five distinct marks). Draw it as inline SVG so it scales.
- Name 17px / 600. Model line: 15px / 400 / #717171 with the maker logo (14px) before the text and a 4px gap.
- Footer (same band): left = tool tiles: 22x22, radius 7, background #fff, 1px solid #E7E7E7, logo 14px. The first tile sits flush; each next one margin-left -6px with a 2px ring of the band colour (box-shadow 0 0 0 2px #F0F0F0) so they read as overlapping. If there are more than three tools: show three tiles, then a "+N" text chip (N = tools.length - 3; the recording shows "+1").
- Right = status:
  - working: plain text "Working", 14px, 500, #111 (with a subtle shimmer, see Motion).
  - idle: plain text "Idle", 14px, 400, #9A9A9A.
  - waiting: a pill "Waiting": background #F2E5D0; color #924803; border-radius 8px; padding 3px 9px; 14px; 500.
- Waiting marker: a 10px amber dot #D27D06 with a 2px white ring (box-shadow 0 0 0 2px #FDFDFD), absolutely positioned at the top-right corner of the mark tile (about top -4px, right -4px). The same marker sits at the top-right of the avatar on an owner person's card while their escalation is open.

ESCALATION STATES
- Effective status: if any open escalation has from === node.id then "waiting", else node.status (default "working").
- Owner: escalation.to if given, else walk up parents from "from" until kind === "person". (refunds -> noah; test-runner -> code-review -> mara.)
- On the owner's card while an escalation is open:
  - border 1px solid #E0AD5D plus box-shadow 0 0 0 1px #E6B76A, 0 6px 24px rgba(210,125,6,.12);
  - the amber dot on the avatar;
  - the footer band becomes a request strip: background #FBF3E2; content: that agent's 18x18 glyph tile, then "{agent.name} asks" in #8D4B09 (14.5px, 500), then a right-aligned "→" in #8D4B09. It replaces "Owns N agents".
- Header shows the "N waiting" chip (count of open escalations) and the working count excludes waiting agents.
- Resolving (escalation removed from props): everything reverts; counts update.

DETAIL PANEL
- Click or Enter/Space on a card opens one panel, positioned directly below that card, left-aligned to the card's left edge, width 352px, z-index above the chart. Border-radius 18px; background #FDFDFD; border 1px solid #E6E6E6; box-shadow 0 24px 60px rgba(0,0,0,.14); padding 18px 20px. A short vertical line from the card's port touches the panel's top edge.
- Person panel:
  - header: 36px avatar + name 18px/600 + role 15px #717171.
  - if this person owns an open escalation: a request box (margin-top 14px; background #FDF4E4; border 1px solid #E4C48E; border-radius 12px; padding 12px 14px):
    - top row: 18px glyph tile + "Refunds asks" (15px, 500, #8D4B09).
    - question: the escalation label, 17px, 500, #0B0B0B, margin 6px 0 12px.
    - buttons, right aligned, gap 8: "Reply" (background #fff; border 1px #E4E4E4; color #111; radius 10px; padding 6px 12px; 14px 500; render only when onReply is provided) and "Approve" (background #0B0B0B; color #fff; same size). Click -> onApprove(escalation) / onReply(escalation).
  - divider #ECECEC; then a "Reports to" row (15px #717171) with 18px avatar + name 16px; divider; then "Owns {n} agents" label (15px #717171) and rows: 18px glyph, name 16px, maker logo 14px, right-aligned status (Working text / Waiting pill / Idle text).
  - with no escalation: just the header, Reports to, and the Owns rows (as in the recording at 7.2s).
- Agent panel:
  - header: 40px mark tile + name 18px/600 + model line (logo + 15px #717171). Right: current status (Waiting pill, or plain Working/Idle).
  - rows, label column 15px #717171 about 92px wide, value column 16px #111:
    - Owner -> 18px avatar + name
    - Runs under -> glyph 18px + name (only when the parent is an agent)
    - Now -> task ("Running 214 tests on PR #482")
    - Asks -> escalation label ("Mara Lindqvist – One flaky test – rerun or skip?")
    - Uses -> tools inline: 20px logo tile + name each ("GitHub Actions", "Vercel preview")
  - hairline dividers after the header and before "Uses".
- Only one panel at a time; clicking another card switches; clicking outside or Esc closes. The panel overlays the chart and never pushes cards.
- If an escalation is approved while its owner's panel is open, the request box disappears and the rest of the panel stays (recording at 6.2s).

INTERACTION AND KEYBOARD
- Roving tabindex: the whole chart is one Tab stop. Arrow keys move the active card: Up = parent; Down = first child; Left/Right = the card before/after it on the same level; Home = top card; End = last card.
- Enter or Space toggles the active card's panel. With a request, focus moves to Approve. Tab inside the panel moves between Reply and Approve; Esc closes and returns focus to the card.
- Click a card = same toggle.
- Pointerover a card: chain highlight (see Tree and connectors). Pointerout restores.
- The component is controlled: status changes and escalation removal happen in the parent through props/callbacks.

ACCESSIBILITY
- Root role="tree", aria-label={title}. Every card role="treeitem" with aria-level, aria-posinset and aria-setsize; aria-expanded reflects its open panel.
- Accessible name includes name, role or model, status or owned count, tools, and any request. e.g. "Noah Bennett, Support lead, owns 2 agents, Refunds asks: Refund €640 for order #48213?"; "Refunds, Sonnet 4.5, waiting, tools Stripe and Slack."
- aria-live="polite" region announces a new escalation: "Refunds asks Noah Bennett: Refund €640 for order #48213?".
- Focus rings only for keyboard (:focus-visible, 2px outline, 2px offset).
- Respect prefers-reduced-motion.

MOTION
- Mount: cards fade/scale in with a small stagger (opacity 0 -> 1, scale .96 -> 1, 250ms, 40ms apart, document order); connector lines draw from port to arrowhead (stroke-dashoffset to 0, 350ms).
- New escalation (animate only for an id not seen before; a rerender with the same id does not replay it):
  - A light (about 6px bright dot with a soft glow and a short fading trail) runs along the connector path from the agent up through any intermediate agents to the owner person's card. The line behind it turns amber #D27D06 and stays amber. While the escalation stays open a light keeps running the path (loop about 1.2s).
  - On arrival: one amber ring goes out from the person's card (ring expands to 14px, fades, 500ms); a thin white sheen sweeps across the request strip (700ms).
  - Removal (approve) is instant, no reverse animation.
- Working agents: their dot-matrix dots light up in a diagonal wave (each dot delayed by row+col * 60ms; loop 1.4s) and the word "Working" has a subtle moving sheen (background-clip: text, ~2s loop). Idle has no motion.
- Header counts tween over about 250ms when they change.
- Hover transitions 150ms ease.
- prefers-reduced-motion: reduce disables all of it (no travel light, ring, sheen, twinkle, count tween, mount draw). The escalation must still read: static amber line + Waiting pill + request strip.

DARK MODE
- Switches when an ancestor has class "dark" or attribute data-theme="dark".
- Tokens: page #1A1A1C; card #252527; card border rgba(255,255,255,.08); footer #1E1E20; text #F3F3F3; secondary #9C9C9C; connector #3A3A3D; port fill #252527, stroke #3A3A3D; amber dot and line stay #D27D06; waiting pill background #3A2E1C, text #F0B35A; request box background #2C2519, border #5A4526, amber text #E8A64B; accent gradients at about 10% over #252527.

RESPONSIVE
- Measure the container with ResizeObserver. When the natural tree width does not fit, fall back to an indented list with the same cards: cards stacked in tree order, one 18px left rail with elbow connectors. In list mode ArrowUp/ArrowDown = previous/next card.
- Cards stay 230px wide in every state; long names truncate with ellipsis. No horizontal scroll.

ACCEPTANCE CHECK against the recording (timestamps from the 24.2s video)
1. 0.5s: title "Operations"; right "3 people · 4/5 working"; root Lena Hoffmann ("Leads 2 people" + 2 mini avatars) over Noah Bennett ("Owns 2 agents") and Mara Lindqvist ("Owns 3 agents"); Triage (Haiku 4.5) Working; Refunds (Sonnet 4.5) Working; Code review (GPT-5) Working; its children Test runner (Gemini 2.5) Working and Docs writer (Sonnet 4.5) Idle; grey connectors with ports and arrowheads.
2. 2.5s: escalation from refunds. "1 waiting" chip; "3 people · 3/5 working"; Refunds card: Waiting pill + amber dot; Noah card: amber border + dot + strip "Refunds asks →"; amber path Noah-Refunds; Lena-Noah connector dark.
3. 5.2s: click Noah: panel with request box "Refunds asks / Refund €640 for order #48213?" and Reply + Approve; "Reports to Lena Hoffmann"; "Owns 2 agents": Triage Working, Refunds Waiting.
4. 6.2s: click Approve: "1 waiting" gone; "3 people · 5/5 working"; Refunds Working; Noah back to normal; panel still open without the request box.
5. 7.2s: click Mara: panel "Owns 3 agents": Code review Working, Test runner Working, Docs writer Working.
6. 10.5s: escalation from test-runner: "1 waiting"; "3 people · 3/5 working"; Test runner Waiting; amber path Test runner -> Code review -> Mara; Mara strip "Test runner asks →".
7. 11.5s: click Test runner: agent panel with Owner Mara Lindqvist; Runs under Code review; Now "Running 214 tests on PR #482"; Asks "Mara Lindqvist – One flaky test – rerun or skip?"; Uses GitHub Actions, Vercel preview.
8. 13.5s: hover Refunds: its chain to the root dark, everything else fades.
9. about 14.5s: dark mode on; same component, dark tokens.
10. Turn on prefers-reduced-motion: no animation runs, the amber escalation is still shown.

DELIVERABLES
- AgentOrgChart.tsx, AgentOrgChart.css, an index export.
- A demo page using the fixture above, with a button to add each escalation and Approve/Reply wired to remove it, so the result can be compared with the recording.
- AGENT_ORG_CHART.md: props, keyboard map, the tokens used.

OUT OF SCOPE
- No backend, polling, persistence or extra routes; do not touch other screens.
````

---

## Appendix: evidence notes (not part of the prompt)

**How the frames were made.** ffmpeg 8.1 at `/opt/homebrew/bin/ffmpeg` (not on PATH). Downloaded the top HLS variant to `flohoeller-agent-org-chart-2046.mp4` (2046x1850, 60 fps, 24.235 s, 5.06 MB, no audio). Contact sheet at 1 fps: `contact-1fps.png` (4x6 tiles). Dense sheet at 4 fps around the first escalation: `contact-escalation-1.png`. 18 full frames at 0.5, 2.5, 3.5, 4.2, 5.2, 6.2, 7.2, 8.5, 10.5, 11.5, 12.5, 13.5, 15.0, 16.5, 18.0, 20.0, 22.0, 24.0 s. Crops: header, Lena, Noah, Triage, Test runner, waiting states, both panels, glyph sheet.

**Measured geometry (image px at 2046 wide, so divide by 2 for CSS px)**
- Cards 460 px wide (= 230 CSS px). Person card height 203 px (~101 CSS); root card 211 px. Level tops: root 386, level 2 672, level 3 about 930, level 4 about 1240.
- Triage card x 52..512, Refunds 542..1001 (centres 282 and 771, average 526 = Noah's centre); Code review 1276..1736 (centre 750 = Mara's centre); Test runner 1032..1520 and Docs writer 1500..1982 (centres 638 and 871, average 754 = Code review's centre).
- Port circle about 20 px diameter (10 CSS); arrowheads about 16x16 px (8x8 CSS); connector stroke about 3 px (1.5 CSS).
- Avatar 88 px (44 CSS). Mark tile 80 to 88 px (40 to 44 CSS). Footer band about 75 px (37 CSS).

**Sampled colours (light)**
- page #F7F7F7; card top #FDFDFD; card border #E6E6E6; footer #F0F0F0; secondary text #717171.
- escalation: dot #D27D06; waiting pill bg #F2E5D0, text #924803; strip text #8D4B09.
- agent accents: Triage #0A8BFA on #DFF2FD; Refunds #9B35F2 on #F0E5FB; Code review #16C38D on #E1F6F2; Test runner #E01A8F on #F9E2F0; Docs writer green on #E9F9EF.
- dark: page #1A1A1C; card #252527; footer #1E1E20.

**Reading of the escalation flow from the frames**
- The escalation starts about 0.7 s in; the amber line already reaches Noah by about 1.0 s (travel is fast, roughly 0.3 s for the direct child-to-parent path).
- At 2.5 s the Refunds card shows the "Waiting" pill and the amber dot; Noah's card border is amber and his footer is the strip "Refunds asks →".
- At 5.2 s the panel is open with the request box; at 6.2 s (after Approve) the panel is still open with no request box, the pill is gone, counts read "3 people · 5/5 working".
- At 8.5 s Test runner goes Waiting; by 10.5 s the amber path runs Test runner -> Code review -> Mara and Mara's strip reads "Test runner asks →".
- At 11.5 s the Test runner detail panel is open (Owner / Runs under / Now / Asks / Uses).
- Theme switches to dark around 14.5 s; the rest of the video repeats the same states in dark.

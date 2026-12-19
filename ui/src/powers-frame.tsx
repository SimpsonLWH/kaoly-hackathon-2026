import type { ReactNode } from "react";
import type { GlyphName } from "./glyphs";
import type { PowersTab } from "./powers-types";
import { go } from "./router";

import { Section } from "./shell";
import "./powers.css";

// The Powers frame: a sub-nav column (My powers, Routines, Skills, Integrations, a
// hairline, Shared with me, Explore) beside the page. The tabs and a routine's own page share it.

// The pages that read the live data. The rest keep their place in the code until each is moved over; their addresses open Routines.
export const LIVE_TABS: readonly PowersTab[] = ["routines", "integrations", "explore"];

const NAV: { tab: PowersTab; label: string; icon?: GlyphName; divider?: boolean }[] = [
  { tab: "mine", label: "My powers" },
  { tab: "routines", label: "Routines", icon: "loop" },
  { tab: "skills", label: "Skills", icon: "books" },
  { tab: "integrations", label: "Integrations", icon: "link" },
  { tab: "shared", label: "Shared with you", divider: true },
  { tab: "explore", label: "Explore" },
];

export function PowersFrame({ lit, children }: { lit: PowersTab; children: ReactNode }) {
  return (
    <Section
      title="Powers"
      subClass="sub-powers"
      nav={NAV.filter((n) => LIVE_TABS.includes(n.tab)).map((n) => ({
        label: n.label,
        icon: n.icon,
        divider: n.divider,
        on: n.tab === lit,
        onClick: () => go({ name: "powers", tab: n.tab }),
      }))}
    >
      {children}
    </Section>
  );
}

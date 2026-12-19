import { Component, createContext, type ReactNode, useContext } from "react";
import { useSidebar } from "./data/sidebar";
import { enabled } from "./features";
import { isInviteOnly } from "./invite-only-model";
import { badgeCount, powersLabel, type SidebarData } from "./sidebar-model";

// The small numbers on the rail's entries, from the sidebar read (convex/sidebar.ts). The read happens once, above the rail
// (RailBadgesProvider); the rail takes what it needs from context, so a screen with no connection (the mock-ups) simply has none.

const RailBadgesContext = createContext<SidebarData | null>(null);

// The numbers are extra: if the read fails the app goes on without them. A refusal that means "not on the list" is not ours and goes up.
class Quietly extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError(error: unknown) {
    if (isInviteOnly(error)) throw error;
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.warn("The rail's numbers couldn't be read.", error);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function Source({ children }: { children: ReactNode }) {
  const side = useSidebar();
  return <RailBadgesContext.Provider value={side ?? null}>{children}</RailBadgesContext.Provider>;
}

export function RailBadgesProvider({ children }: { children: ReactNode }) {
  if (!enabled("sidebar")) return <>{children}</>;
  return (
    <Quietly fallback={children}>
      <Source>{children}</Source>
    </Quietly>
  );
}

/** What the Powers entry shows: the number of results you haven't read, a pulse while a routine runs, and the words for both. */
export function usePowersBadge(): { text: string | null; running: boolean; label: string | null } {
  const side = useContext(RailBadgesContext);
  if (!side?.sections.routines) return { text: null, running: false, label: null };
  const text = badgeCount(side.badges.unreadResults);
  return { text, running: !text && side.badges.routinesRunning > 0, label: powersLabel(side.badges) };
}

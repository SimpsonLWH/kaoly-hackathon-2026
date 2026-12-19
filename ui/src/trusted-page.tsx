import { useState } from "react";
import { type PersonMatch, usePeople } from "./data/people";
import { useSuggestions, useTrustedLists } from "./data/trusted-lists";
import { enabled } from "./features";
import { DEFAULT_AGENT_KEY } from "./tool-modes-model";
import type { Suggestion, TrustedList } from "./trusted-model";
import { TrustedTable } from "./trusted-table";
import "./trusted-page.css";

// People you trust: one table of the people and companies your AI employee may count as trusted, with the groups it found that you can
// trust in one tap. Adding is one box; removing asks first.

export function TrustedPage() {
  // Suggested groups need convex/trustedLists.ts `suggestions`; until it is on, the page shows only the groups you trust.
  return enabled("trusted-suggestions") ? <Wired suggestionsOn /> : <Wired suggestionsOn={false} />;
}

/** The trusted groups, live, as the props the view takes. */
export function useTrustedViewProps(suggestionsOn: boolean): TrustedViewProps {
  const { lists, problem, setProblem, save, remove } = useTrustedLists();
  const found = useSuggestions(suggestionsOn);
  const keys = lists?.[0]?.agentKeys ?? [DEFAULT_AGENT_KEY];
  const [typed, onType] = useState("");
  const emails = (lists ?? []).flatMap((l) => l.addresses);
  const people = usePeople(enabled("people-search"), typed, emails);
  return {
    matches: people.matches,
    relationships: people.relationships,
    names: people.names,
    onType,
    lists,
    suggestions: found.suggestions,
    problem: problem ?? found.problem,
    setProblem,
    onTrust: (s) => found.accept(s, "skip", keys),
    onChange: async (l, entries) => {
      // A group with no one left is gone.
      if (entries.addresses.length + entries.domains.length === 0) return remove(l.name);
      return save({ name: l.name, agentKeys: l.agentKeys, mode: l.mode, ...entries });
    },
    onTrustGroup: (l) =>
      save({ name: l.name, agentKeys: l.agentKeys, addresses: l.addresses, domains: l.domains, mode: "skip" }),
    onCreate: (name, entries) => save({ name, agentKeys: keys, mode: "skip", ...entries }),
  };
}

function Wired({ suggestionsOn }: { suggestionsOn: boolean }) {
  return <TrustedView {...useTrustedViewProps(suggestionsOn)} />;
}

export interface TrustedViewProps {
  /** Undefined while loading. */
  lists: TrustedList[] | undefined;
  suggestions: Suggestion[];
  problem: string | null;
  /** People the owner knows who match what is being typed in the add box. */
  matches: PersonMatch[];
  /** A relationship for an address, in lower case, when one is known. */
  relationships: Record<string, string>;
  /** A real name for an address, in lower case, when one is known; the row shows it instead of the address's handle. */
  names?: Record<string, string>;
  onType: (typed: string) => void;
  /** Lets your AI employee write to a group without waiting for your Go. */
  onTrustGroup: (l: TrustedList) => Promise<unknown>;
  /** A group whose rows are lit for a moment. */
  flashGroup?: string;
  setProblem: (p: string | null) => void;
  onTrust: (s: Suggestion) => Promise<unknown>;
  onChange: (l: TrustedList, entries: { addresses: string[]; domains: string[] }) => Promise<unknown>;
  onCreate: (name: string, entries: { addresses: string[]; domains: string[] }) => Promise<unknown>;
}

export function TrustedView(props: TrustedViewProps) {
  return (
    <div className="trusted">
      <TrustedTable {...props} />
      {props.problem && (
        <p className="problem" role="alert">
          {props.problem}
        </p>
      )}
    </div>
  );
}

/** The table on its own, for pages that host it. */
export function TrustedGroups(props: TrustedViewProps) {
  return <TrustedTable {...props} />;
}

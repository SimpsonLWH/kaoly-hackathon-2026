import { useState } from "react";
import type { PersonMatch } from "./data/people";
import { askConfirm } from "./dialogs";
import { TIcon } from "./glyphs";
import { SettingsSelect } from "./settings-select";
import { entryFromTyped, filterRows, type Suggestion, type TrustedList, trustedRows } from "./trusted-model";
import { AvatarStack, RowMenu } from "./trusted-parts";

// People you trust as one table: a row per person or company with the group it is in, a search, a filter by group and one box to
// add someone. Groups your AI employee found sit above it as single rows with Trust.

/** A relationship as a word, or a dash when none is known. */
function relationshipWords(r: string | undefined): string {
  return r ? r[0]?.toUpperCase() + r.slice(1) : "\u2014";
}

const DEFAULT_GROUP = "Trusted";

export interface TrustedTableProps {
  /** Undefined while loading. */
  lists: TrustedList[] | undefined;
  suggestions: Suggestion[];
  onTrust: (s: Suggestion) => Promise<unknown>;
  /** Saves a group with its new people and companies. */
  onChange: (l: TrustedList, entries: { addresses: string[]; domains: string[] }) => Promise<unknown>;
  /** Makes the first group of someone trusted. */
  onCreate: (name: string, entries: { addresses: string[]; domains: string[] }) => Promise<unknown>;
  setProblem: (p: string | null) => void;
  matches: PersonMatch[];
  relationships: Record<string, string>;
  names?: Record<string, string>;
  onType: (typed: string) => void;
  onTrustGroup: (l: TrustedList) => Promise<unknown>;
  flashGroup?: string;
}

export function TrustedTable(props: TrustedTableProps) {
  const { lists, suggestions } = props;
  const [search, setSearch] = useState("");
  const [group, setGroup] = useState("");
  const [adding, setAdding] = useState(false);
  const [typed, setTyped] = useState("");
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const shown = suggestions.filter((s) => !hidden.has(s.id));
  const rows = filterRows(trustedRows(lists ?? [], props.names), search, group);
  // A column of dashes looks broken: it shows once any row has a relationship.
  const anyRelationship = rows.some((r) => props.relationships[r.entry.toLowerCase()]);

  const add = async (picked?: string) => {
    const entry = picked ?? entryFromTyped(typed);
    if (!entry) {
      props.setProblem("Type an email address, or a company's web address like northwind.com.");
      return;
    }
    props.setProblem(null);
    const target = (group && lists?.find((l) => l.name === group)) || lists?.[0];
    const one = entry.startsWith("@") ? { addresses: [], domains: [entry] } : { addresses: [entry], domains: [] };
    if (target) {
      if ([...target.addresses, ...target.domains].includes(entry)) {
        setTyped("");
        props.onType("");
        setAdding(false);
        return;
      }
      await props.onChange(target, {
        addresses: [...target.addresses, ...one.addresses],
        domains: [...target.domains, ...one.domains],
      });
    } else await props.onCreate(DEFAULT_GROUP, one);
    setTyped("");
    props.onType("");
    setAdding(false);
  };

  const remove = async (l: TrustedList, entry: string, name: string) => {
    const ok = await askConfirm({
      title: `Stop trusting ${name}?`,
      body: "Your AI employee goes back to waiting for your Go for them.",
      confirmLabel: "Stop trusting",
      danger: true,
    });
    if (!ok) return;
    await props.onChange(l, {
      addresses: l.addresses.filter((a) => a !== entry),
      domains: l.domains.filter((d) => d !== entry),
    });
  };

  return (
    <section className="trusted-section" aria-label="People you trust">
      {shown.length > 0 && (
        <div className="trust-card">
          {shown.map((s) => (
            <div key={s.id} className="trust-row">
              <AvatarStack people={s.sample} />
              <div className="trust-row-main">
                <span className="trust-row-name">{s.name}</span>
                <span className="trust-row-sub">
                  Noticed from your email: {s.reason}, {s.count} people
                </span>
              </div>
              <button type="button" className="trust-pill" onClick={() => void props.onTrust(s)}>
                Trust
              </button>
              <RowMenu
                label={`More for ${s.name}`}
                items={[{ label: "Not now", onSelect: () => setHidden(new Set(hidden).add(s.id)) }]}
              />
            </div>
          ))}
        </div>
      )}

      <div className="trust-tools">
        <label className="trust-search">
          <TIcon name="search" size={14} />
          <input
            type="search"
            aria-label="Search people you trust"
            placeholder="Search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        {lists && lists.length > 1 && (
          <SettingsSelect
            label="Show group"
            value={group}
            options={[{ value: "", label: "All groups" }, ...lists.map((l) => ({ value: l.name, label: l.name }))]}
            onChange={setGroup}
          />
        )}
        <button type="button" className="trust-add" onClick={() => setAdding(!adding)}>
          <TIcon name="plus" size={14} />
          Add
        </button>
      </div>
      {adding && (
        <div className="trust-add-box">
          <input
            className="settings-text"
            aria-label="Add someone you trust"
            placeholder="A name, an email, or a company's web address"
            value={typed}
            onChange={(e) => {
              setTyped(e.target.value);
              props.onType(e.target.value);
            }}
            onKeyDown={(e) => e.key === "Enter" && void add()}
          />
          {typed.trim() && props.matches.length > 0 && (
            <ul className="trust-matches" aria-label="People who match">
              {props.matches.map((m) => (
                <li key={m.email}>
                  <button type="button" onClick={() => void add(m.email.toLowerCase())}>
                    <span className="trust-name">{m.name ?? m.email}</span>
                    {m.name && <span className="trust-contact">{m.email}</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {lists === undefined ? (
        <p className="empty">Loading…</p>
      ) : (
        <table className="trust-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Contact</th>
              <th>Group</th>
              {anyRelationship && <th>Relationship</th>}
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const l = lists.find((x) => x.name === r.group) as TrustedList;
              return (
                <tr key={r.key} data-group={r.group} className={props.flashGroup === r.group ? "flash" : undefined}>
                  <td className="trust-name" title={r.name}>
                    {r.name}
                  </td>
                  {/* When the name is the address, the Contact cell would repeat it, so it stays empty. */}
                  <td className="trust-contact" title={r.contact}>
                    {r.contact === r.name ? "" : r.contact}
                  </td>
                  <td>
                    <span className="trust-tag">
                      {r.group}
                      {l.mode === "skip" && <TIcon name="check" size={11} className="trust-tag-tick" />}
                    </span>
                  </td>
                  {anyRelationship && (
                    <td className="trust-contact">{relationshipWords(props.relationships[r.entry.toLowerCase()])}</td>
                  )}
                  <td className="trust-end">
                    <RowMenu
                      label={`More for ${r.name}`}
                      items={[
                        { label: "Stop trusting", danger: true, onSelect: () => void remove(l, r.entry, r.name) },
                      ]}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {lists && rows.length === 0 && (
        <p className="empty">{lists.length === 0 || (!search && !group) ? "No one yet." : "No one matches."}</p>
      )}
    </section>
  );
}

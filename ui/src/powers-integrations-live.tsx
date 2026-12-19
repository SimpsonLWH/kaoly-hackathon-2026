import { useState } from "react";
import { AppMark } from "./brand-icon";
import { useIntegrationsCatalog } from "./data/integrations-catalog";
import { TIcon } from "./glyphs";
import { type CatalogFilter, type CatalogItem, cardAction, counts, sections } from "./integrations-catalog-model";
import { go } from "./router";
import { openInstallApps } from "./shell-menus";
import "./powers-integrations-live.css";

// Powers > Integrations, live on convex/integrations.ts: a search, All / Connected, then the cards under the reference's headings
// (ui-map/powers-tabs, MEASURED.md). A card shows its app's mark, its name and one line: "Connected" with a dot once it is,
// otherwise what it does. Google opens Connected accounts and Text messages the ways to reach your Pemble. Only apps that really connect are listed.
//
// Not here, because nothing backs them yet: Add integration (a tool server by its address), the Team chip, Request an integration,
// and every catalog app that can't be connected yet (Outlook, WhatsApp, Telegram, Slack, Notion, Linear, GitHub), plus the reference's
// long tail.

const CHIPS: { id: CatalogFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "connected", label: "Connected" },
];

export function PowersIntegrationsLive() {
  const items = useIntegrationsCatalog();
  const [filter, setFilter] = useState<CatalogFilter>("all");
  const [query, setQuery] = useState("");
  if (items === undefined) return <p className="t-empty">Loading…</p>;
  const n = counts(items);
  const groups = sections(items, filter, query);
  return (
    <div className="pi">
      <label className="pi-search">
        <TIcon name="search" size={16} />
        <input
          type="search"
          aria-label="Search integrations"
          placeholder="Search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <div className="pi-chips" role="tablist" aria-label="Show">
        {CHIPS.map((c) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={filter === c.id}
            className={`pi-chip${filter === c.id ? " on" : ""}`}
            onClick={() => setFilter(c.id)}
          >
            {c.label}
            <span className="pi-chip-count">{n[c.id]}</span>
          </button>
        ))}
      </div>
      {groups.length === 0 && (
        <p className="pi-empty">{query.trim() ? "No integrations match your search." : "Nothing connected yet."}</p>
      )}
      {groups.map((g) => (
        <section key={g.category} className="pi-section" aria-labelledby={`pi-${slug(g.category)}`}>
          <h2 className="pi-heading" id={`pi-${slug(g.category)}`}>
            {g.category}
          </h2>
          <div className="pi-grid">
            {g.cards.map((c) => (
              <Card key={c.slug} item={c} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

// Catalog slugs whose brand mark has another name.
const MARK: Record<string, string> = { text: "textmessaging", microsoft: "outlook" };

function slug(s: string) {
  return s.toLowerCase().replace(/[^a-z]+/g, "-");
}

function Card({ item }: { item: CatalogItem }) {
  const action = cardAction(item);
  const body = (
    <>
      <span className="pi-mark" aria-hidden="true">
        <AppMark slug={MARK[item.slug] ?? item.slug} name={item.name} size={28} />
      </span>
      <span className="pi-text">
        <span className="pi-name">{item.name}</span>
        {item.connected ? (
          <span className="pi-line pi-connected">
            <span className="pi-dot" aria-hidden="true" />
            Connected
          </span>
        ) : (
          <span className="pi-line">{item.blurb}</span>
        )}
      </span>
    </>
  );
  if (!action) return <div className="pi-card off">{body}</div>;
  return (
    <button
      type="button"
      className="pi-card"
      onClick={() =>
        action === "google" ? go({ name: "settings", section: "connected-accounts" }) : openInstallApps()
      }
    >
      {body}
    </button>
  );
}

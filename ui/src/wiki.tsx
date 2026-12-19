import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { changeTitle, updateDay } from "./agent-helpers";
import { api } from "./api";
import { useAllApprovals } from "./data/approvals";
import { actions } from "./data/backend";
import { useProfile } from "./data/profile";
import { useTrustedLists } from "./data/trusted-lists";
import {
  BRAIN_GROUPS,
  type GroupCard,
  type GroupView,
  saveWikiPage,
  useContradictionCards,
  useParkedRetries,
  useWikiGroup,
  useWikiPage,
  useWikiPages,
  useWikiUpdates,
} from "./data/wiki";
import { mascotUrl } from "./agent-accent";
import { AgentFace } from "./agent-face";
import { ClaimCard } from "./claim-card";
import { faceKeyOf } from "./agent-mood";
import type { GlyphName } from "./glyphs";
import { TIcon } from "./glyphs";
import { orLeave } from "./gone";
import { LoadBoundary } from "./load-boundary";
import { Prose, type WikiLinks } from "./markdown";
import { hubFacts, hubLinks } from "./overview-hub";
import { PopupMenu } from "./popup-menu";
import { plainError } from "./request";
import { go, parse } from "./router";
import { DEFAULT_AGENT_KEY } from "./tool-modes-model";
import type {
  ClaimConfidence,
  GraphNode,
  KnowledgeGraph,
  Memory,
  TeamClaim,
  TeamPage,
  TeamPageVersion,
  WikiFact,
  WikiPage,
  WikiPageSummary,
  WikiSection,
  WikiSource,
  WikiUpdate,
} from "./types";
import { Avatar } from "./ui";
import { MAP, NOTES, openRoute, PEOPLE, RECENT, useOpenWikiChat, WikiFrame } from "./wiki-frame";
import { editedLabel, RECENT_PREVIEW, recentShown } from "./wiki-markup";
import { type RawBlock, rawEdits, rawText } from "./wiki-raw-edit";
import {
  confidenceWord,
  fromLine,
  MAP_HEIGHT,
  MAP_WIDTH,
  mapLayout,
  nodeRows,
  observedWhen,
  sourceLine,
  titleFromSlug,
} from "./wiki-team-model";
import "./wiki.css";

// The wiki: the page tree in the sub-nav column, the open page centred in the
// content column with an infobox beside it, and each section editable on hover. Page links in the
// prose open the page in this tab; a citation number shows its source on hover. "Edit by asking"
// opens the shared wiki chat with the page as its scope. People and projects are the team's: every
// teammate's version of the page is shown, each marked with whose agent it came from, and the claims
// behind it carry their sources. The owner corrects or removes their own claims. The map shows the
// team's people and projects and how they connect.

function errorText(err: unknown): string {
  return plainError(err);
}

// The pages shared across the team: people and projects.
export const isTeamPage = (slug: string): boolean => slug.startsWith("people/") || slug.startsWith("projects/");

// The page titles and the way to open a page, for every link in the wiki's prose.
const WikiNavContext = createContext<{
  titles: ReadonlyMap<string, string>;
  onOpen: (slug: string) => void;
  current?: string;
}>({
  titles: new Map(),
  onOpen: () => undefined,
});

function useWikiLinks(sources: WikiSource[]): WikiLinks {
  const nav = useContext(WikiNavContext);
  return { titles: nav.titles, onOpen: nav.onOpen, sources, ...(nav.current ? { current: nav.current } : {}) };
}

export function Wiki({ slug }: { slug?: string }) {
  const current = slug ?? "overview";
  return (
    <LoadBoundary key={current}>
      <WikiFrame current={current}>
        {(pages, problem) => {
          const titles = new Map<string, string>([
            [RECENT, "Recent updates"],
            ...(pages ?? []).map((p): [string, string] => [p.slug, p.title]),
          ]);
          const open = (next: string) => go(openRoute(next));
          return (
            <WikiNavContext.Provider value={{ titles, onOpen: open, current }}>
              <div className="wiki-page">
                {problem && (
                  <p className="problem" role="alert">
                    {problem}
                  </p>
                )}
                {!pages && !problem && <p className="t-empty">Loading…</p>}
                <LoadBoundary key={current}>
                  {current === RECENT ? (
                    <RecentUpdates />
                  ) : current === MAP ? (
                    <p className="t-empty">This page isn't here yet.</p>
                  ) : (
                    pages && (
                      <PageView
                        key={current}
                        slug={current}
                        pages={pages}
                        onRecent={() => go({ name: "wiki", slug: RECENT })}
                      />
                    )
                  )}
                </LoadBoundary>
              </div>
            </WikiNavContext.Provider>
          );
        }}
      </WikiFrame>
    </LoadBoundary>
  );
}

/** Notes: the index of what the agent saved about you (Split's memory), newest first. */
function NotesPage() {
  const [notes, setNotes] = useState<Memory[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    api
      .memories()
      .then((r) => setNotes(r.memories))
      .catch((err: unknown) => setProblem(errorText(err)));
  }, []);
  const sorted = [...(notes ?? [])].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return (
    <article className="wiki-article">
      <h1 className="wiki-title">Notes</h1>
      <p className="wiki-lede">
        {notes && notes.length === 0 ? "Index of saved notes. None have been saved yet." : "Index of saved notes."}
      </p>
      {notes && notes.length === 0 && (
        <p className="wiki-body-text">
          This page collects the notes your AI employee saves about you, sorted into themed groups. Groups will be added as
          notes build up.
        </p>
      )}
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
      {!notes && !problem && <p className="t-empty">Loading…</p>}
      {sorted.length > 0 && (
        <ul className="wiki-notes">
          {sorted.map((n) => (
            <li key={n.id}>
              <p>{n.text}</p>
              <time dateTime={new Date(n.createdAt).toISOString()}>{updateDay(new Date(n.createdAt).getTime())}</time>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

// Work the nightly pass gave up on after three tries. It stays until the owner retries or dismisses it.
function ParkedList() {
  const { items, retry, dismiss } = useParkedRetries();
  if (!items || items.length === 0) return null;
  return (
    <ul className="wiki-hub">
      {items.map((item) => (
        <li key={item.id}>
          {item.kind === "recompute_page"
            ? "Couldn\u2019t update a page."
            : `Couldn\u2019t read ${item.count === 1 ? "one item" : `${item.count} items`}.`}{" "}
          <button type="button" className="text-action" onClick={() => void retry(item.id)}>
            Try again
          </button>{" "}
          <button type="button" className="text-action" onClick={() => void dismiss(item.id)}>
            Dismiss
          </button>
        </li>
      ))}
    </ul>
  );
}

// What your AI employee noticed and wants confirmed before it remembers it: the waiting memory proposals, answered here or anywhere else.
function SuggestedList() {
  const cards = useAllApprovals();
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const proposals = (cards ?? []).filter((card) => card.proposal);
  const contextOf = (card: (typeof proposals)[number]) => (card.why.kind === "reading" ? card.why.context : "");
  if (proposals.length === 0) return null;
  const answer = async (id: string, approve: boolean) => {
    setBusy(id);
    setProblem(null);
    try {
      await actions.decide(id, approve);
    } catch (error) {
      setProblem(plainError(error));
    } finally {
      setBusy(null);
    }
  };
  return (
    <section className="wiki-section" aria-labelledby="wiki-suggested">
      <h2 id="wiki-suggested">Suggested for you to confirm</h2>
      <ul className="wiki-hub">
        {proposals.map((card) => (
          <li key={card._id}>
            {contextOf(card) === "from a sent email" ? (
              // Read out of mail: shown as what the mail said, in quotes, never as your own words.
              <q>{card.proposal?.value}</q>
            ) : (
              card.proposal?.value
            )}{" "}
            <span className="t-empty">({contextOf(card)})</span>{" "}
            <button
              type="button"
              className="text-action"
              disabled={busy === card._id}
              onClick={() => void answer(card._id, true)}
            >
              Yes, remember
            </button>{" "}
            <button
              type="button"
              className="text-action"
              disabled={busy === card._id}
              onClick={() => void answer(card._id, false)}
            >
              No
            </button>
          </li>
        ))}
      </ul>
      {problem && <p className="t-empty">{problem}</p>}
    </section>
  );
}

function PageView({ slug, pages, onRecent }: { slug: string; pages: WikiPageSummary[]; onRecent: () => void }) {
  return BRAIN_GROUPS.some((g) => g.slug === slug) ? (
    <GroupPageView slug={slug} />
  ) : (
    <PlainPageView slug={slug} pages={pages} onRecent={onRecent} />
  );
}

function PlainPageView({ slug, pages, onRecent }: { slug: string; pages: WikiPageSummary[]; onRecent: () => void }) {
  const { page } = useWikiPage(slug);
  const [problem, setProblem] = useState<string | null>(null);
  if (page === null)
    // The first page is always there to open, even before anything is learned: that is an empty story, not a missing page.
    return slug === "overview" || pages.some((p) => p.slug === slug) ? (
      <p className="t-empty">There is nothing on this page yet.</p>
    ) : (
      <p className="t-empty">There is no such page.</p>
    );
  if (!page) return <p className="t-empty">Loading…</p>;
  const written = page.sections.some((s) => s.markdown.trim());
  const isOverview = slug === "overview";
  const hub = isOverview ? <OverviewHub pages={pages} onRecent={onRecent} /> : null;
  const hasInfobox = !isOverview && page.facts.length > 0;
  const isPerson = slug.startsWith("people/");
  return (
    <article className="wiki-article">
      {isPerson ? (
        <div className="wiki-title-row">
          <h1 className="wiki-title">{page.title}</h1>
          <PageEditMenu title={page.title} />
        </div>
      ) : (
        <h1 className="wiki-title">{page.title}</h1>
      )}
      {page.summary || slug === "overview" ? (
        <p className="wiki-lede">{page.summary || OVERVIEW_LEDE}</p>
      ) : (
        <hr className="wiki-rule" />
      )}
      {slug === "overview" && <RecentBox onAll={onRecent} />}
      {slug === "notes" && <ParkedList />}
      {slug === "notes" && <SuggestedList />}
      <div className="wiki-top">
        <div className="wiki-main">
          {!written && <p className="t-empty">Nothing written on this page yet.</p>}
          {page.sections.map((s) => (
            <SectionView
              key={s.id}
              slug={page.slug}
              pageTitle={page.title}
              section={s}
              onSaved={() => undefined}
              onProblem={setProblem}
              rawEdit={(page.raw?.length ?? 0) > 0}
              {...(page.raw ? { raw: page.raw } : {})}
            />
          ))}
          {problem && (
            <p className="problem" role="alert">
              {problem}
            </p>
          )}
          {hub}
          {!hasInfobox && !isOverview && <p className="wiki-edited">{editedLabel(page.updatedAt)}</p>}
        </div>
        {isOverview && <OverviewCard pages={pages} title={page.title} updatedAt={page.updatedAt} />}
        {hasInfobox && <Infobox facts={page.facts} title={page.title} updatedAt={page.updatedAt} person={isPerson} />}
      </div>
      <PageFooter page={page} pages={pages} />
    </article>
  );
}

/** The Overview's side card: name, email, saved notes, people pages, then "Last edited". */
function OverviewCard({ pages, title, updatedAt }: { pages: WikiPageSummary[]; title: string; updatedAt: number }) {
  const { page } = useWikiPage("overview");
  if (!page) return null;
  // The company's own facts and sources, then how many pages and groups the brain holds.
  const facts = [
    ...page.facts,
    { key: "Pages", value: String(pages.filter((p) => p.parent !== null).length + 1) },
    { key: "Groups", value: String(BRAIN_GROUPS.filter((g) => pages.some((p) => p.slug === g.slug)).length) },
  ];
  return <Infobox facts={facts} title="Brévane" updatedAt={updatedAt || page.updatedAt || Date.now()} />;
}

/** How many notes were saved; null while loading or when it can't be read. */
function useNotesCount(): number | null {
  const [n, setN] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    api
      .memories()
      .then((r) => live && setN(r.memories.length))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  return n;
}

/** Under the Overview paragraph: the pages to go to, each with a short line, then the way to Recent updates. */
function OverviewHub({ pages, onRecent }: { pages: WikiPageSummary[]; onRecent: () => void }) {
  const nav = useContext(WikiNavContext);
  const links = hubLinks(pages);
  if (links.length === 0) return null;
  return (
    <>
      <ul className="wiki-hub">
        {links.map((l) => (
          <li key={l.slug}>
            <button type="button" className="wiki-link" onClick={() => nav.onOpen(l.slug)}>
              {l.label}
            </button>
            {` – ${l.line}`}
          </li>
        ))}
      </ul>
      <p className="wiki-body-text">
        See{" "}
        <button type="button" className="wiki-link" onClick={onRecent}>
          Recent updates
        </button>{" "}
        for what changed lately.
      </p>
    </>
  );
}

/** The infobox: a card with the name over an avatar, then the fact rows, then "Edited". */
function Infobox({
  facts,
  title,
  updatedAt,
  person = false,
}: {
  facts: WikiFact[];
  title: string;
  updatedAt: number;
  person?: boolean;
}) {
  const name = facts.find((f) => f.key === "Name")?.value || title;
  return (
    <div className="wiki-infobox-wrap">
      <aside className="wiki-infobox" aria-label={person ? "Person" : "Facts"}>
        <div className="wiki-infobox-head">
          <div className="wiki-infobox-name">{name}</div>
          {person && <Avatar name={name} size={128} />}
        </div>
        <dl>
          {facts.map((f) => (
            <div key={f.key}>
              <dt>{f.key}</dt>
              <dd>{f.value}</dd>
            </div>
          ))}
        </dl>
        {person && <PersonActions name={name} email={facts.find((f) => /e-?mail/i.test(f.key))?.value ?? ""} />}
      </aside>
      <p className="wiki-edited">{editedLabel(updatedAt)}</p>
    </div>
  );
}

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/;
const TRUST_LIST = "People I trust";

/** Under a person's card: ask them to join Kaoly (opens a note in the owner's mail, nothing is sent) and trust them. */
function PersonActions({ name, email }: { name: string; email: string }) {
  const address = email.match(EMAIL)?.[0].toLowerCase() ?? "";
  const { lists, save, problem } = useTrustedLists();
  const trusted = !!address && (lists ?? []).some((l) => l.addresses.some((a) => a.toLowerCase() === address));
  if (!address) return null;
  const first = name.split(" ")[0] || name;
  const note = `Hi ${first},\n\nI use Kaoly to keep on top of my work. Come and try it: https://kaoly-brevane.vercel.app`;
  const [adding, setAdding] = useState(false);
  const trust = () => {
    if (adding) return;
    setAdding(true);
    const mine = lists?.find((l) => l.name === TRUST_LIST);
    void Promise.resolve(
      save(
        mine
          ? { ...mine, addresses: [...mine.addresses, address] }
          : { name: TRUST_LIST, agentKeys: [DEFAULT_AGENT_KEY], mode: "skip", addresses: [address], domains: [] },
      ),
    ).finally(() => setAdding(false));
  };
  return (
    <div className="wiki-person-actions">
      <a
        className="wiki-person-invite"
        href={`mailto:${encodeURIComponent(address).replace(/%40/g, "@")}?subject=${encodeURIComponent("Come and try Kaoly")}&body=${encodeURIComponent(note)}`}
      >
        Invite to Kaoly
      </a>
      <button type="button" className="wiki-person-trust" disabled={trusted || !lists || adding} onClick={trust}>
        <TIcon name="shield" size={16} />
        {trusted ? "Trusted contact" : "Add as trusted contact"}
      </button>
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}

/** The person page's Edit control: Edit opens the chat scoped to the page; the arrow holds the rest. */
function PageEditMenu({ title }: { title: string }) {
  const openChat = useOpenWikiChat();
  const edit = () => openChat({ label: title });
  return (
    <div className="wiki-edit-split">
      <button type="button" className="wiki-edit-main" onClick={edit}>
        Edit
      </button>
      <PopupMenu
        label="More ways to edit"
        triggerClass="wiki-edit-arrow"
        trigger={<TIcon name="chevronDown" size={16} />}
        groups={[
          {
            rows: [
              { label: "Edit by asking", icon: "chat", onSelect: edit },
              {
                label: "Copy link",
                icon: "link",
                onSelect: () => void navigator.clipboard?.writeText(window.location.href).catch(() => undefined),
              },
            ],
          },
        ]}
      />
    </div>
  );
}

/** The footer: What links here and Related pages, two columns under the article, each with an icon head. */
function PageFooter({ page, pages }: { page: WikiPage; pages: WikiPageSummary[] }) {
  const titles = new Map(pages.map((p) => [p.slug, p.title] as const));
  if (page.linksOut.length === 0 && page.linksHere.length === 0) return null;
  return (
    <footer className="wiki-related">
      <PageLinks label="What links here" icon="back" tag={page.title} slugs={page.linksHere} titles={titles} />
      <PageLinks label="Related pages" icon="link" slugs={page.linksOut} titles={titles} />
    </footer>
  );
}

/** Under the Overview title when the page has no summary of its own. */
const OVERVIEW_LEDE = "What Brévane knows, built from its data exports, documents and interviews.";

/** The Overview's Recent updates card: the newest two dated lines, Show more, and View all updates. */
export function RecentBox({ onAll }: { onAll: () => void }) {
  const { pages } = useWikiPages();
  const updates = useWikiUpdates(pages);
  const [more, setMore] = useState(false);
  if (!updates || updates.length === 0) return null;
  const shown = recentShown(updates, more);
  return (
    <section className="wiki-recent-box" aria-label="Recent updates">
      <div className="wiki-recent-head">
        <h2>Recent updates</h2>
        <button type="button" className="text-action" onClick={onAll}>
          View all updates →
        </button>
      </div>
      <ul>
        {shown.map((u) => (
          <li key={u.id}>
            <UpdateLine update={u} />
          </li>
        ))}
      </ul>
      {updates.length > RECENT_PREVIEW && (
        <button type="button" className="wiki-show-more" aria-expanded={more} onClick={() => setMore((m) => !m)}>
          {more ? "Show less" : "Show more"}
        </button>
      )}
    </section>
  );
}

/** One dated line of Recent updates: the date in bold, then the sentence with its links and citations. */
function UpdateLine({ update }: { update: WikiUpdate }) {
  const links = useWikiLinks(update.sources ?? []);
  const sentence = update.what || changeTitle(update);
  return (
    <div className="wiki-update-line" data-at={new Date(update.at).toISOString()}>
      <Prose text={`**${updateDay(update.at)}** – ${sentence}`} wiki={links} />
    </div>
  );
}

function PageLinks({
  label,
  icon,
  tag,
  slugs,
  titles,
}: {
  label: string;
  icon: "back" | "link";
  tag?: string;
  slugs: string[];
  titles: Map<string, string>;
}) {
  const nav = useContext(WikiNavContext);
  if (!slugs.length) return null;
  return (
    <div className="wiki-related-row">
      <h2>
        <svg
          viewBox="0 0 16 16"
          width="16"
          height="16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.3"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          {icon === "back" ? (
            <path d="M3 6.5h6a3.5 3.5 0 0 1 0 7H6M3 6.5l2.5-2.5M3 6.5l2.5 2.5" />
          ) : (
            <path d="M6.5 9.5l3-3M7 4.5l.8-.8a2.5 2.5 0 0 1 3.5 3.5l-.8.8M9 11.5l-.8.8a2.5 2.5 0 0 1-3.5-3.5l.8-.8" />
          )}
        </svg>
        {label}
      </h2>
      <ul>
        {slugs.map((s) => (
          <li key={s}>
            <button type="button" className="wiki-link" onClick={() => nav.onOpen(s)}>
              {titles.get(s) ?? titleFromSlug(s)}
            </button>
            {tag && <span className="wiki-related-tag">{tag}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---- A person or project, as the team has it -----------------------------------------------

export function TeamPageView({ slug }: { slug: string }) {
  const [team, setTeam] = useState<TeamPage | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    orLeave(api.knowledgePage(slug), "page")
      .then((r) => live && setTeam(r))
      .catch((err: unknown) => live && setProblem(errorText(err)));
    return () => {
      live = false;
    };
  }, [slug]);
  if (problem)
    return (
      <p className="problem" role="alert">
        {problem}
      </p>
    );
  if (!team) return <p className="t-empty">Loading…</p>;
  return <TeamPageBody slug={slug} team={team} />;
}

function TeamPageBody({ slug, team }: { slug: string; team: TeamPage }) {
  const [versions, setVersions] = useState<TeamPageVersion[]>(team.versions);
  const [claims, setClaims] = useState<TeamClaim[]>(team.claims);
  const [problem, setProblem] = useState<string | null>(null);
  const isPerson = slug.startsWith("people/");
  // The asker's own version leads; a page nobody has written yet still has a title, from its slug.
  const primary = versions.find((v) => v.mine)?.page ?? versions[0]?.page ?? null;
  const title = primary?.title ?? titleFromSlug(slug);
  const written = versions.some((v) => v.page.sections.some((s) => s.markdown.trim()));
  const savedMine = (page: WikiPage) => setVersions((list) => list.map((v) => (v.mine ? { ...v, page } : v)));

  return (
    <article className="wiki-article">
      {isPerson ? (
        <div className="wiki-title-row">
          <h1 className="wiki-title">{title}</h1>
          <PageEditMenu title={title} />
        </div>
      ) : (
        <h1 className="wiki-title">{title}</h1>
      )}
      {primary?.summary ? <p className="wiki-lede">{primary.summary}</p> : <hr className="wiki-rule" />}
      <div className="wiki-top">
        <div className="wiki-main">
          {!written && claims.length === 0 && (
            <p className="t-empty">Nothing written on this page yet.</p>
          )}
          {problem && (
            <p className="problem" role="alert">
              {problem}
            </p>
          )}
          {versions.map((v) =>
            v.page.sections
              .filter((s) => v.mine || s.markdown.trim())
              .map((s) =>
                v.mine ? (
                  <SectionView
                    key={`${v.ownerId}-${s.id}`}
                    slug={slug}
                    pageTitle={title}
                    section={s}
                    onSaved={savedMine}
                    onProblem={setProblem}
                  />
                ) : (
                  <TeammateSection key={`${v.ownerId}-${s.id}`} from={v.from} section={s} />
                ),
              ),
          )}
          <ClaimsSection claims={claims} onChange={setClaims} onProblem={setProblem} />
        </div>
        {primary && (primary.facts.length > 0 || isPerson) && (
          <Infobox facts={primary.facts} title={title} updatedAt={primary.updatedAt} person={isPerson} />
        )}
      </div>
    </article>
  );
}

// A section a teammate's agent wrote. Read only: the owner of that agent changes it.
function TeammateSection({ from, section }: { from: string; section: WikiSection }) {
  const links = useWikiLinks(section.sources);
  return (
    <section className="wiki-section" aria-labelledby={`wiki-team-${section.id}`}>
      {section.heading && (
        <div className="wiki-section-head">
          <h2 id={`wiki-team-${section.id}`}>{section.heading}</h2>
        </div>
      )}
      <p className="wiki-attribution">{fromLine(from, false)}</p>
      <div className="wiki-prose">
        <Prose text={section.markdown} wiki={links} />
      </div>
    </section>
  );
}

// The claims behind a page: each fact, how sure the agent is, when it was seen and where from.
// The owner of a claim can correct its wording or confidence, or remove it.
function ClaimsSection({
  claims,
  onChange,
  onProblem,
}: {
  claims: TeamClaim[];
  onChange: (claims: TeamClaim[]) => void;
  onProblem: (message: string) => void;
}) {
  if (claims.length === 0) return null;
  const replace = (id: string, next: TeamClaim | null) =>
    onChange(next ? claims.map((c) => (c.id === id ? next : c)) : claims.filter((c) => c.id !== id));
  return (
    <div className="wiki-section">
      <div className="wiki-section-head">
        <h2>Claims / Citations</h2>
      </div>
      <table className="wiki-claims">
        <thead>
          <tr>
            <th>Claim</th>
            <th>Confidence</th>
            <th>Observed at</th>
            <th>Source</th>
          </tr>
        </thead>
        <tbody>
          {claims.map((c) => (
            <ClaimRow key={c.id} claim={c} onReplace={(next) => replace(c.id, next)} onProblem={onProblem} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ClaimRow({
  claim,
  onReplace,
  onProblem,
}: {
  claim: TeamClaim;
  onReplace: (next: TeamClaim | null) => void;
  onProblem: (message: string) => void;
}) {
  const [mode, setMode] = useState<"read" | "edit" | "remove">("read");
  const [text, setText] = useState(claim.text);
  const [confidence, setConfidence] = useState<ClaimConfidence>(claim.confidence);
  const [busy, setBusy] = useState(false);

  async function save() {
    const words = text.trim();
    if (!words) return;
    setBusy(true);
    try {
      onReplace((await api.correctClaim(claim.id, { text: words, confidence })).claim);
      setMode("read");
    } catch (err) {
      onProblem(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    try {
      await api.removeClaim(claim.id);
      onReplace(null);
    } catch (err) {
      onProblem(errorText(err));
      setBusy(false);
    }
  }

  return (
    <tr>
      <td>
        {mode === "edit" ? (
          <form
            className="wiki-claim-edit"
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <label className="sr-only" htmlFor={`claim-${claim.id}`}>
              Claim
            </label>
            <input id={`claim-${claim.id}`} value={text} maxLength={500} onChange={(e) => setText(e.target.value)} />
            <label className="sr-only" htmlFor={`confidence-${claim.id}`}>
              Confidence
            </label>
            <select
              id={`confidence-${claim.id}`}
              value={confidence}
              onChange={(e) => setConfidence(e.target.value as ClaimConfidence)}
            >
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
            <div className="wiki-edit-actions">
              <button type="button" className="text-action" onClick={() => setMode("read")}>
                Cancel
              </button>
              <button type="submit" className="t-primary-btn" disabled={busy || !text.trim()}>
                {busy ? "Saving…" : "Save"}
              </button>
            </div>
          </form>
        ) : (
          <>
            <span>{claim.text}</span>
            {claim.mine && mode === "read" && (
              <span className="wiki-claim-actions">
                <button
                  type="button"
                  className="text-action"
                  aria-label={`Correct: ${claim.text}`}
                  onClick={() => setMode("edit")}
                >
                  Correct
                </button>
                <button
                  type="button"
                  className="text-action"
                  aria-label={`Remove: ${claim.text}`}
                  onClick={() => setMode("remove")}
                >
                  Remove
                </button>
              </span>
            )}
            {claim.mine && mode === "remove" && (
              <span className="wiki-claim-actions">
                <span>Remove this fact?</span>
                <button type="button" className="text-action" onClick={() => setMode("read")}>
                  Keep it
                </button>
                <button type="button" className="text-action" disabled={busy} onClick={() => void remove()}>
                  {busy ? "Removing…" : "Remove"}
                </button>
              </span>
            )}
          </>
        )}
      </td>
      <td>{confidenceWord(claim.confidence)}</td>
      <td>{observedWhen(claim.observedAt)}</td>
      <td>
        <span className="wiki-claim-source">{sourceLine(claim.sourceKind, claim.sourceRef)}</span>
        {!claim.mine && <span className="wiki-attribution">{fromLine(claim.from, false)}</span>}
      </td>
    </tr>
  );
}

// ---- The map -------------------------------------------------------------------------------

const KIND_WORDS: Record<GraphNode["kind"], string> = {
  team: "Team",
  member: "Teammate",
  person: "Person",
  project: "Project",
  client: "Client",
  topic: "Topic",
};

export function MapPage() {
  const [graph, setGraph] = useState<KnowledgeGraph | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  useEffect(() => {
    api
      .knowledgeGraph()
      .then(setGraph)
      .catch((err: unknown) => setProblem(errorText(err)));
  }, []);
  const layout = useMemo(() => (graph ? mapLayout(graph) : null), [graph]);
  const node =
    layout?.nodes.find((n) => n.id === selected) ?? layout?.nodes.find((n) => n.you) ?? layout?.nodes[0] ?? null;
  const rows = graph && node ? nodeRows(node, graph) : [];

  return (
    <article className="wiki-article">
      <h1 className="wiki-title">Map</h1>
      <p className="wiki-lede">The people and projects in the company brain, and how they connect.</p>
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
      {!graph && !problem && <p className="t-empty">Loading…</p>}
      {layout && layout.nodes.length === 0 && (
        <p className="t-empty">Nothing on the map yet. It fills in as Kaoly learns about your people and projects.</p>
      )}
      {layout && node && (
        <div className="wiki-top">
          <div className="wiki-main">
            <div className="wiki-map">
              <svg
                viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
                preserveAspectRatio="xMidYMid meet"
                role="img"
                aria-label="Map of people and projects"
              >
                {layout.edges.map((e) => (
                  <line key={`${e.kind}-${e.from}-${e.to}`} className="edge" x1={e.x1} y1={e.y1} x2={e.x2} y2={e.y2} />
                ))}
                {layout.nodes.map((n) => (
                  <g
                    key={n.id}
                    className={`node${n.you ? " you" : ""}${node.id === n.id ? " on" : ""}`}
                    onClick={() => setSelected(n.id)}
                    role="button"
                    tabIndex={0}
                    aria-label={n.label}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") setSelected(n.id);
                    }}
                  >
                    <circle cx={n.x} cy={n.y} r={n.you ? 46 : 36} />
                    <text x={n.x} y={n.y - 2} textAnchor="middle">
                      {n.you ? "You" : n.label}
                    </text>
                    <text className="sub" x={n.x} y={n.y + 16} textAnchor="middle">
                      {n.you ? n.label : KIND_WORDS[n.kind]}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
          </div>
          <aside className="wiki-infobox" aria-label="Selected">
            <h2 className="wiki-map-title">{node.label}</h2>
            <dl>
              {rows.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
            {node.slug && (
              <div className="wiki-map-open">
                <button type="button" className="t-pill" onClick={() => node.slug && go(openRoute(node.slug))}>
                  Open page
                </button>
              </div>
            )}
          </aside>
        </div>
      )}
    </article>
  );
}

// ---- Sections of the owner's own pages -------------------------------------------------------

function SectionView({
  slug,
  pageTitle,
  section,
  onSaved,
  onProblem,
  rawEdit = true,
  raw,
}: {
  slug: string;
  pageTitle: string;
  section: WikiSection;
  /** Whether the section's words can be edited by hand. Your own story is changed by asking. */
  rawEdit?: boolean;
  /** The page's blocks, when it is a memory page: the edit then saves block by block (convex/wikiSave.ts), not as one section. */
  raw?: RawBlock[];
  onSaved: (page: WikiPage) => void;
  onProblem: (message: string) => void;
}) {
  const [mode, setMode] = useState<"read" | "edit">("read");
  const openChat = useOpenWikiChat();
  const links = useWikiLinks(section.sources);
  const done = (page: WikiPage) => {
    onSaved(page);
    setMode("read");
  };
  const hasText = section.markdown.trim().length > 0;
  if (section.collapsed && hasText)
    return (
      <section className="wiki-section">
        <details className="topic-hidden">
          <summary>{section.heading}</summary>
          <div className="wiki-prose">
            <Prose text={section.markdown} wiki={links} />
          </div>
        </details>
      </section>
    );
  return (
    <section className="wiki-section" aria-labelledby={`wiki-${section.id}`}>
      <div className="wiki-section-head">
        {section.heading && (
          <h2 id={`wiki-${section.id}`} className={hasText || mode !== "read" ? undefined : "wiki-section-empty"}>
            {section.heading}
          </h2>
        )}
        {mode === "read" && (
          // Section controls show on hover or focus, so the text reads clean.
          <div className="wiki-actions">
            {rawEdit && (
              <button
                type="button"
                className="text-action"
                aria-label={`Edit ${section.heading || pageTitle} raw`}
                onClick={() => setMode("edit")}
              >
                Edit
              </button>
            )}
            <button
              type="button"
              className="text-action"
              aria-label={`Edit ${section.heading || pageTitle} with chat`}
              onClick={() => openChat({ label: pageTitle })}
            >
              Ask about this
            </button>
          </div>
        )}
      </div>
      {mode === "read" && hasText && (
        <div className="wiki-prose">
          <Prose text={section.markdown} wiki={links} />
        </div>
      )}
      {mode === "edit" && (
        <ManualEdit
          slug={slug}
          section={section}
          {...(raw ? { raw } : {})}
          onDone={done}
          onCancel={() => setMode("read")}
          onProblem={onProblem}
        />
      )}
    </section>
  );
}

function ManualEdit({
  slug,
  section,
  raw,
  onDone,
  onCancel,
  onProblem,
}: {
  slug: string;
  section: WikiSection;
  raw?: RawBlock[];
  onDone: (page: WikiPage) => void;
  onCancel: () => void;
  onProblem: (message: string) => void;
}) {
  const [text, setText] = useState(raw ? rawText(raw) : section.markdown);
  const [saving, setSaving] = useState(false);
  async function save() {
    setSaving(true);
    try {
      if (raw) {
        const edits = rawEdits(raw, text);
        if (edits.length > 0) await saveWikiPage(slug, edits);
        // The page is live, so it shows the saved words on its own.
        setSaving(false);
        onCancel();
        return;
      }
      onDone((await api.editSection(slug, section.id, text)).page);
    } catch (err) {
      onProblem(errorText(err));
    } finally {
      setSaving(false);
    }
  }
  return (
    <form
      className="wiki-edit"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <label className="sr-only" htmlFor={`edit-${section.id}`}>
        {section.heading}
      </label>
      <textarea
        id={`edit-${section.id}`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={Math.min(14, Math.max(4, text.split("\n").length + 1))}
        maxLength={raw ? 40000 : 4000}
      />
      <div className="wiki-edit-actions">
        <button type="button" className="text-action" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="t-primary-btn" disabled={saving}>
          {saving ? "Saving…" : "Save"}
        </button>
      </div>
    </form>
  );
}

function RecentUpdates() {
  const cards = useContradictionCards();
  if (!cards) return <p className="t-empty">Loading…</p>;
  if (!cards.length) return <p className="t-empty">Nothing yet. New findings show here.</p>;
  const against = cards.filter((c) => c.verdict?.tone === "bad").length;
  return (
    <article className="wiki-article">
      <h1 className="wiki-title">Recent updates</h1>
      <p className="wiki-lede">
        {cards.length} claims checked against the data in the last build. {against} did not hold up.
      </p>
      <AskChips label="Recent updates" questions={GROUP_QUESTIONS.contradictions ?? []} />
      <CardGrid cards={cards} big={3} />
    </article>
  );
}

// ---- Group pages ----

const GROUP_QUESTIONS: Record<string, string[]> = {
  branches: ["Which branch invoices faster, and why?", "Is Lyon really more profitable than Paris?", "Where do the two branches lose money?"],
  departments: ["Which team is most stretched?", "Who chases late payments?", "Which teams have an AI employee helping?"],
  "data-sources": ["Which export has the most gaps?", "How many invoices are in the data?", "What do the call logs show?"],
  memos: ["What did the leadership meeting decide?", "What does court protection change?", "What should every van carry?"],
  interviews: ["What do people complain about most?", "What did the finance chief say about cash?", "What slows the schedulers down?"],
  topics: ["Where is money slipping away?", "Why do jobs wait for parts?", "How fast do quotes go out?"],
  contradictions: ["Do we really bill everything?", "How long do customers take to pay?", "How fast do quotes really go out?"],
  "ai-employees": ["What can the Billing chaser do?", "What does Tom know about quotes?", "Which AI employee helps with parts?"],
};

// The AI employee who helps each department.
const DEPT_EMPLOYEE: Record<string, string> = {
  "dept-finance": "emp_billing_01",
  "dept-planification": "emp_dispatch_01",
  "dept-logistique": "emp_parts_01",
  "dept-commerce": "emp_tom_01",
};
const EMPLOYEE_LABEL: Record<string, string> = {
  emp_tom_01: "Tom · Repair quotes",
  emp_billing_01: "Billing chaser",
  emp_dispatch_01: "Dispatch",
  emp_parts_01: "Parts coordinator",
};

/** The employee's own page when the app has one; else the wiki page about what they know. */
function openEmployee(id: string, wikiSlug: string, onOpen: (slug: string) => void) {
  const route = parse(`/team/employee/${id}`);
  if (route.name !== "notfound") go(route);
  else onOpen(wikiSlug);
}

function Face({ id, size }: { id: string; size: number }) {
  const face = faceKeyOf(id);
  const img = <img src={face ? `/faces/${face}.png` : mascotUrl("robot")} alt="" width={size} height={size} />;
  return face ? <AgentFace face={face} size={size} fallback={img} label={EMPLOYEE_LABEL[id] ?? "AI employee"} /> : img;
}

function GroupPageView({ slug }: { slug: string }) {
  const { view, problem } = useWikiGroup(slug);
  if (problem) return <p className="t-empty">{problem}</p>;
  if (view === null) return <p className="t-empty">There is no such page.</p>;
  if (!view) return <p className="t-empty">Loading…</p>;
  return (
    <article className="wiki-article">
      <h1 className="wiki-title">{view.title}</h1>
      <p className="wiki-lede">{view.intro}</p>
      <div className="wiki-top">
        <div className="wiki-main">
          <AskChips label={view.title} questions={GROUP_QUESTIONS[slug] ?? []} />
          {view.branchRows.length > 0 && <BranchTable view={view} />}
          {slug === "ai-employees" ? (
            <EmployeeGrid cards={view.cards} />
          ) : (
            <CardGrid cards={view.cards} big={slug === "contradictions" ? 3 : 0} dept={slug === "departments"} />
          )}
        </div>
        <Infobox facts={groupFacts(view)} title={view.title} updatedAt={view.builtAt} />
      </div>
    </article>
  );
}

function groupFacts(view: GroupView): WikiFact[] {
  const built = new Date(view.builtAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const facts: WikiFact[] = [
    { key: "Pages", value: String(view.cards.length) },
    { key: "Facts", value: view.facts.toLocaleString("en-GB") },
    { key: "Source files", value: String(view.sources) },
  ];
  const verdicts = view.cards.filter((c) => c.verdict);
  if (verdicts.length) {
    const count = (tone: string) => verdicts.filter((c) => c.verdict?.tone === tone).length;
    facts.push({ key: "Verdicts", value: `${count("bad")} contradicted · ${count("good")} supported · ${count("mid")} partly` });
  }
  facts.push({ key: "Last built", value: built });
  return facts;
}

function AskChips({ label, questions }: { label: string; questions: string[] }) {
  const openChat = useOpenWikiChat();
  if (!questions.length) return null;
  return (
    <div className="wiki-ask" aria-label="Ask about this">
      <span className="wiki-ask-label">Ask about this</span>
      {questions.map((q) => (
        <button key={q} type="button" className="wiki-ask-chip" onClick={() => openChat({ label, question: q })}>
          <TIcon name="chat" size={14} />
          {q}
        </button>
      ))}
    </div>
  );
}

function CardGrid({ cards, big = 0, dept = false }: { cards: GroupCard[]; big?: number; dept?: boolean }) {
  const lead = cards.slice(0, big);
  const rest = cards.slice(big);
  const grid = cards.some((c) => c.claim) ? "wiki-cards wiki-cards-claims" : "wiki-cards";
  return (
    <>
      {lead.length > 0 && (
        <div className={`${grid} wiki-cards-big`}>
          {lead.map((c) => (
            <PageCard key={c.slug} card={c} big />
          ))}
        </div>
      )}
      <div className={grid}>
        {rest.map((c) => (
          <PageCard key={c.slug} card={c} employee={dept ? DEPT_EMPLOYEE[c.apiSlug] : undefined} />
        ))}
      </div>
    </>
  );
}

function PageCard({ card, big = false, employee }: { card: GroupCard; big?: boolean; employee?: string | undefined }) {
  const nav = useContext(WikiNavContext);
  if (card.claim) return <ClaimCard card={card} claim={card.claim} big={big} onOpen={() => nav.onOpen(card.slug)} />;
  return (
    <div className={`wiki-card${big ? " wiki-card-big" : ""}`}>
      <button type="button" className="wiki-card-open" onClick={() => nav.onOpen(card.slug)}>
        <span className="wiki-card-head">
          <span className="wiki-card-icon">
            <TIcon name={card.icon as GlyphName} size={16} />
          </span>
          <span className="wiki-card-title">{card.title}</span>
        </span>
        <span className="wiki-card-line">{card.line}</span>
        {card.stats.length > 0 && (
          <span className="wiki-card-stats">
            {card.stats.map((s) => (
              <span key={s.value} className="wiki-card-stat">
                <b>{s.value}</b> {s.label}
              </span>
            ))}
          </span>
        )}
        <span className="wiki-card-chips">
          {card.verdict ? (
            <span className={`wiki-chip wiki-verdict-${card.verdict.tone}`}>{card.verdict.word}</span>
          ) : (
            <span className="wiki-chip">{card.kind}</span>
          )}
          <span className="wiki-card-facts">{card.facts} facts</span>
        </span>
      </button>
      {employee && (
        <button
          type="button"
          className="wiki-face-chip"
          onClick={() => openEmployee(employee, `employee-${employee.replaceAll("_", "-")}`, nav.onOpen)}
        >
          <Face id={employee} size={24} />
          {EMPLOYEE_LABEL[employee]}
        </button>
      )}
    </div>
  );
}

function EmployeeGrid({ cards }: { cards: GroupCard[] }) {
  const nav = useContext(WikiNavContext);
  return (
    <div className="wiki-cards">
      {cards.map((c) => {
        const id = c.apiSlug.slice("employee-".length);
        return (
          <div key={c.slug} className="wiki-card wiki-card-employee">
            <button type="button" className="wiki-card-open" onClick={() => openEmployee(id, c.slug, nav.onOpen)}>
              <span className="wiki-card-head">
                <Face id={id} size={44} />
                <span className="wiki-card-title">{EMPLOYEE_LABEL[id] ?? c.title}</span>
              </span>
              <span className="wiki-card-line">{c.line}</span>
              <span className="wiki-card-chips">
                <span className="wiki-chip">AI employee</span>
                <span className="wiki-card-facts">{c.facts} facts</span>
              </span>
            </button>
            <button type="button" className="wiki-card-more" onClick={() => nav.onOpen(c.slug)}>
              What {EMPLOYEE_LABEL[id]?.split(" ·")[0] ?? "it"} knows →
            </button>
          </div>
        );
      })}
    </div>
  );
}

function BranchTable({ view }: { view: GroupView }) {
  const nav = useContext(WikiNavContext);
  return (
    <section className="wiki-section" aria-labelledby="wiki-branch-compare">
      <div className="wiki-section-head">
        <h2 id="wiki-branch-compare">Paris and Lyon side by side</h2>
      </div>
      <div className="wiki-compare-wrap">
        <table className="wiki-compare">
          <thead>
            <tr>
              <th scope="col" />
              <th scope="col">Paris</th>
              <th scope="col">Lyon</th>
              <th scope="col">From</th>
            </tr>
          </thead>
          <tbody>
            {view.branchRows.map((r) => (
              <tr key={r.label}>
                <th scope="row">{r.label}</th>
                <td>{r.paris}</td>
                <td>{r.lyon}</td>
                <td className="wiki-compare-from">
                  {r.from.map((f) => (
                    <button key={f.slug} type="button" className="wiki-chip wiki-cite-chip" onClick={() => nav.onOpen(f.slug)}>
                      {f.title}
                    </button>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

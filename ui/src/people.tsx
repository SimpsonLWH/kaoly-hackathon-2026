import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { call } from "./api";
import { BrandIcon } from "./brand-icon";
import { contentApi } from "./content-api";
import { timeAgo } from "./content-helpers";
import type { AliasLink, PersonRow, PersonView } from "./content-types";
import { connectionCalls, useGoogleAccounts } from "./data/connections";
import { useDossier } from "./data/dossier";
import { TIcon } from "./glyphs";
import { orLeave } from "./gone";
import { errorText } from "./library";
import { Prose } from "./markdown";
import { FADE, usePop } from "./motion";
import { PopupMenu } from "./popup-menu";
import { go } from "./router";
import { startJob } from "./store";
import { inviteLink } from "./team-settings-model";
import { WikiFrame } from "./wiki-frame";
import "./people.css";
import { useFocusTrap } from "./focus-trap";

// People, in the Wiki (/wiki/people): everyone the person works with (team, trusted
// contacts, wiki pages) as a table with Sort and Filter, the Invite dialog, and a page per person with
// the contact actions menu, their wiki page, their threads and a read-only dossier made on request.

export type PeopleFilter = "all" | "trusted" | "on" | "off";
const FILTERS: { value: PeopleFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "trusted", label: "Trusted contact" },
  { value: "on", label: "On Pemblo" },
  { value: "off", label: "Not on Pemblo" },
];

/** Lower case, accents folded, apostrophes dropped, other marks as spaces: "O'Brien-Núñez" reads "obrien nunez". */
export function foldName(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/['’`]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** The people filter. Teammates are the people who are on Split; the rest are not (yet). */
export function filterPeople(list: readonly PersonRow[], f: PeopleFilter, q: string): PersonRow[] {
  const needles = foldName(q).split(" ").filter(Boolean);
  return list
    .filter((p) =>
      f === "trusted"
        ? p.sources.includes("trusted")
        : f === "on"
          ? p.sources.includes("team")
          : f === "off"
            ? !p.sources.includes("team")
            : true,
    )
    .filter((p) => {
      const name = foldName(p.name);
      return needles.every((n) => name.includes(n));
    });
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "")).toUpperCase();
}

/** /people and /wiki/people: the list inside the Wiki frame. */
export function PeoplePage() {
  return (
    <WikiFrame current="people">
      {() => (
        <div className="wiki-page">
          <PeopleList />
        </div>
      )}
    </WikiFrame>
  );
}

/** Shown until a Google account has Contacts on: Enable opens Google's consent page for Contacts alone. */
function ContactsBanner() {
  const accounts = useGoogleAccounts();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!accounts || accounts.some((a) => a.status === "active" && a.products.includes("contacts"))) return null;
  const enable = async () => {
    setBusy(true);
    setFailed(false);
    try {
      window.location.assign(await connectionCalls.start("contacts"));
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };
  return (
    <aside className="ppl-banner" aria-label="Contact photos and details">
      <BrandIcon name="google-contacts" size={28} />
      <div className="ppl-banner-text">
        <strong>Show contact photos and details</strong>
        <span>
          {failed
            ? "That did not open. Try again."
            : "Connect Google Contacts to enrich these profiles with photos and details from your contacts."}
        </span>
      </div>
      <button type="button" className="ppl-btn small" disabled={busy} onClick={() => void enable()}>
        Enable
      </button>
    </aside>
  );
}

export function PeopleList() {
  const [people, setPeople] = useState<PersonRow[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<PeopleFilter>("all");
  const [inviting, setInviting] = useState(false);
  useEffect(() => {
    contentApi
      .people()
      .then((r) => setPeople(r.people))
      .catch((err: unknown) => setProblem(errorText(err)));
  }, []);
  const shown = filterPeople(people ?? [], filter, q);
  return (
    <section className="ppl" aria-labelledby="ppl-title">
      <header className="ppl-head">
        <div>
          <h1 id="ppl-title" className="ppl-title">
            People
          </h1>
          <p className="ppl-lede">
            Your Pemble builds a working profile of the people you work with, drawn from your conversations and
            research. It updates as you go. If anything needs correcting, just ask.
          </p>
        </div>
        <div className="ppl-head-actions">
          <button type="button" className="ppl-btn" onClick={() => setInviting(true)}>
            Invite to Pemblo
          </button>
          {/* Split's contacts are trusted contacts: they're added in Settings. */}
          <button
            type="button"
            className="ppl-btn primary"
            onClick={() => go({ name: "settings", section: "trusted-contacts" })}
          >
            <TIcon name="user" size={16} /> Create contact
          </button>
        </div>
      </header>
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
      <ContactsBanner />
      <div className="ppl-tools">
        <label className="ppl-search">
          <TIcon name="search" size={16} />
          <input
            type="search"
            placeholder="Search people..."
            aria-label="Search people"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        {/* The list sorts by Priority, Recent or Alphabetical. Split keeps no ranking and no last-contact
            time for people, so only Alphabetical (the list's order) can be chosen; the others say why. */}
        <PopupMenu
          label="Sort"
          triggerClass="ppl-btn small"
          tick="left"
          width={180}
          trigger="Sort"
          groups={[
            {
              label: "Sort",
              rows: [
                {
                  label: "Priority",
                  checked: false,
                  disabled: true,
                  note: "Pemblo doesn't rank people yet",
                  onSelect: () => undefined,
                },
                {
                  label: "Recent",
                  checked: false,
                  disabled: true,
                  note: "Pemblo doesn't track last contact yet",
                  onSelect: () => undefined,
                },
                { label: "Alphabetical", checked: true, onSelect: () => undefined },
              ],
            },
          ]}
        />
        <PopupMenu
          label="Filter people"
          triggerClass={`ppl-btn icon${filter !== "all" ? " on" : ""}`}
          tick="left"
          width={200}
          trigger={<TIcon name="sliders" size={16} />}
          groups={[
            {
              label: "Presence",
              rows: FILTERS.map((f) => ({
                label: f.label,
                checked: filter === f.value,
                onSelect: () => setFilter(f.value),
              })),
            },
          ]}
        />
      </div>
      {!people && !problem && <p className="t-empty">Loading…</p>}
      {people?.length === 0 && <p className="t-empty">Learning about people in your life</p>}
      {people && people.length > 0 && (
        <div className="ppl-table" role="table" aria-label="People">
          {/* biome-ignore lint/a11y/useFocusableInteractive: a read-only table for screen readers; its cells show data and are not tab stops */}
          <div className="ppl-tr ppl-th" role="row">
            {/* biome-ignore lint/a11y/useFocusableInteractive: a read-only table for screen readers; its cells show data and are not tab stops */}
            <span role="columnheader">Name</span>
            {/* biome-ignore lint/a11y/useFocusableInteractive: a read-only table for screen readers; its cells show data and are not tab stops */}
            <span role="columnheader">Contact</span>
            {/* biome-ignore lint/a11y/useFocusableInteractive: a read-only table for screen readers; its cells show data and are not tab stops */}
            <span role="columnheader">Description</span>
            {/* biome-ignore lint/a11y/useFocusableInteractive: a read-only table for screen readers; its cells show data and are not tab stops */}
            <span role="columnheader" className="ppl-status">
              Status
            </span>
          </div>
          {shown.length === 0 && (
            <p className="t-empty ppl-none">
              {q.trim() ? `No one matches “${q.trim()}”.` : "No one matches this filter."}
            </p>
          )}
          {shown.map((p) => (
            // biome-ignore lint/a11y/useFocusableInteractive: a read-only table for screen readers; its cells show data and are not tab stops
            // biome-ignore lint/a11y/useKeyWithClickEvents: the name button in the row is the keyboard way in; the row's click is the same action for a mouse
            <div
              key={p.slug}
              className="ppl-tr"
              role="row"
              onClick={() => go({ name: "content", section: "people", id: p.slug })}
            >
              {/* biome-ignore lint/a11y/noInteractiveElementToNoninteractiveRole: the name cell is a real button for opening the person; it keeps button semantics for activation */}
              <button
                type="button"
                role="cell"
                className="ppl-name"
                onClick={(e) => {
                  e.stopPropagation();
                  go({ name: "content", section: "people", id: p.slug });
                }}
              >
                <span className="ppl-avatar" aria-hidden="true">
                  {initials(p.name)}
                </span>
                {p.name}
              </button>
              <span role="cell" className="ppl-muted">
                {p.email ?? "—"}
              </span>
              <span role="cell" className="ppl-muted">
                {p.description}
              </span>
              <span role="cell" className="ppl-status">
                {p.sources.includes("team") ? (
                  <span className="ppl-muted">On Pemblo</span>
                ) : (
                  <button
                    type="button"
                    className="ppl-btn small"
                    onClick={(e) => {
                      e.stopPropagation();
                      setInviting(true);
                    }}
                  >
                    Invite
                  </button>
                )}
              </span>
            </div>
          ))}
        </div>
      )}
      <AnimatePresence>{inviting && <InviteDialog key="invite" onClose={() => setInviting(false)} />}</AnimatePresence>
    </section>
  );
}

/** The invite dialog (measured: 448px, 24px padding, 8px radius). Split's real invite is a
 * team invite: an admin makes a one-time sign-up link to send. Split doesn't email it, so the button
 * says what it does. The "Also connect when they join" option and the written note have no Split
 * counterpart and are left out. */
export function InviteDialog({ onClose }: { onClose: () => void }) {
  useFocusTrap();
  const pop = usePop("center");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    field.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [onClose]);

  async function create() {
    setBusy(true);
    setProblem(null);
    try {
      const r = await call<{ token: string }>(
        "POST",
        "/v1/assistant/org/invites",
        email.trim() ? { email: email.trim() } : {},
      );
      setLink(inviteLink(location.origin, r.token));
    } catch (err) {
      setProblem(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <motion.div className="app-scrim" onClick={onClose} {...FADE}>
      <motion.form
        role="dialog"
        aria-modal="true"
        aria-label="Invite to Pemblo"
        className="ppl-dialog"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (!link) void create();
        }}
        {...pop}
      >
        <button type="button" className="ppl-dialog-close" aria-label="Close" onClick={onClose}>
          <TIcon name="close" size={16} />
        </button>
        <h2 className="ppl-dialog-title">Invite to Pemblo</h2>
        <p className="ppl-dialog-text">Pemblo is better with people you know.</p>
        {link ? (
          <>
            <p className="ppl-dialog-text">Send them this link. It works once, for a week.</p>
            <div className="ppl-link">
              <code>{link}</code>
              <button
                type="button"
                className="ppl-btn small"
                onClick={() =>
                  void navigator.clipboard?.writeText(link).then(
                    () => setCopied(true),
                    () => setCopied(false),
                  )
                }
              >
                {copied ? "Copied" : "Copy link"}
              </button>
            </div>
          </>
        ) : (
          <label className="ppl-field">
            <span>Email address</span>
            <span className="ppl-input">
              <TIcon name="mail" size={16} />
              <input
                ref={field}
                type="email"
                placeholder="name@example.com"
                value={email}
                maxLength={254}
                onChange={(e) => setEmail(e.target.value)}
              />
            </span>
            <span className="ppl-caption">
              Pemblo makes a one-time sign-up link for your team, for you to send. It doesn't email them. Only a team
              admin can make one.
            </span>
          </label>
        )}
        {problem && (
          <p className="problem" role="alert">
            {problem}
          </p>
        )}
        <div className="ppl-dialog-actions">
          <button type="button" className="ppl-dialog-cancel" onClick={onClose}>
            {link ? "Done" : "Cancel"}
          </button>
          {!link && (
            <button type="submit" className="ppl-dialog-send" disabled={busy}>
              {busy ? "Making…" : "Create invite link"}
            </button>
          )}
        </div>
      </motion.form>
    </motion.div>
  );
}

export function PersonPage({ slug }: { slug: string }) {
  const [person, setPerson] = useState<PersonView | null>(null);
  const { dossier, research: askToResearch } = useDossier(slug);
  const [asked, setAsked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);
  const [aliases, setAliases] = useState<AliasLink[]>([]);
  const loadAliases = () => contentApi.aliases(slug).then(setAliases, () => setAliases([]));
  useEffect(() => {
    void loadAliases();
  }, [slug]);
  const answer = async (other: string, how: "same" | "different" | "undo") => {
    setProblem(null);
    try {
      await contentApi.decideAlias(slug, other, how);
      await loadAliases();
      setPerson(await orLeave(contentApi.person(slug), "person"));
    } catch (err) {
      setProblem(errorText(err));
    }
  };
  const [forgetting, setForgetting] = useState(false);
  useEffect(() => {
    setAsked(false);
    orLeave(contentApi.person(slug), "person")
      .then(setPerson)
      .catch((err: unknown) => setProblem(errorText(err)));
  }, [slug]);

  const forget = async (email: string) => {
    setProblem(null);
    const id = await startJob(`Forget this person: ${email}`);
    if (id) go({ name: "job", id });
    else setProblem("That didn't send. Try again.");
  };

  const research = async () => {
    setBusy(true);
    setProblem(null);
    try {
      if (dossier) await askToResearch(dossier.email);
      setAsked(true);
    } catch (err) {
      setProblem(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const trusted = person?.sources.includes("trusted") ?? false;
  return (
    <WikiFrame current={`people/${slug}`}>
      {() => (
        <div className="wiki-page person-page">
          {!person &&
            (problem ? (
              <p className="problem" role="alert">
                {problem}
              </p>
            ) : (
              <p className="t-empty">Loading…</p>
            ))}
          {person && (
            <>
              <header className="ppl-person-head">
                <h1 className="ppl-title">{person.name}</h1>
                <div className="ppl-head-actions">
                  <button type="button" className="ppl-btn" onClick={() => void research()} disabled={busy}>
                    {busy ? "Looking…" : "Make a dossier"}
                  </button>
                  {/* "More options": the invite, Add to people you trust, Delete contact. */}
                  <PopupMenu
                    label="More options"
                    triggerClass="ppl-btn icon"
                    width={210}
                    trigger={<TIcon name="chevronDown" size={16} />}
                    groups={[
                      {
                        rows: [
                          { label: "Invite to Pemblo", onSelect: () => setInviting(true) },
                          trusted
                            ? {
                                label: "Add to people you trust",
                                disabled: true,
                                note: "Already a trusted contact",
                                onSelect: () => undefined,
                              }
                            : {
                                label: "Add to people you trust",
                                onSelect: () => go({ name: "settings", section: "trusted-contacts" }),
                              },
                          person.email
                            ? { label: "Remove contact", danger: true, onSelect: () => setForgetting(true) }
                            : {
                                label: "Remove contact",
                                danger: true,
                                disabled: true,
                                note: "People come from your team, trusted contacts and your story. Remove them there.",
                                onSelect: () => undefined,
                              },
                        ],
                      },
                    ]}
                  />
                </div>
              </header>
              {problem && (
                <p className="problem" role="alert">
                  {problem}
                </p>
              )}

              {aliases.map((a) => (
                <section key={a.slug} className="content-section" aria-label="Same person?">
                  {a.state === "proposed" ? (
                    <>
                      <h2 className="wiki-list-heading">Same person?</h2>
                      <p className="lead">
                        {a.email} may be {person.name}.
                      </p>
                      <button type="button" className="ppl-btn" onClick={() => void answer(a.slug, "same")}>
                        Yes, same person
                      </button>{" "}
                      <button type="button" className="ppl-btn" onClick={() => void answer(a.slug, "different")}>
                        No, different people
                      </button>
                    </>
                  ) : (
                    <>
                      <p className="lead">Also seen as {a.email}.</p>
                      <button type="button" className="ppl-btn" onClick={() => void answer(a.slug, "undo")}>
                        Not the same person
                      </button>
                    </>
                  )}
                </section>
              ))}
              {forgetting && person.email && (
                <section className="content-section" aria-label="Remove contact">
                  <h2 className="wiki-list-heading">Remove {person.name}?</h2>
                  <p className="lead">
                    Your Pemble will ask you to confirm in a thread. Once you do, it forgets {person.email} and what it
                    found about them, and never reads them again. What you told it yourself stays until you forget it.
                  </p>
                  <button type="button" className="ppl-btn" onClick={() => void forget(person.email as string)}>
                    Ask to remove
                  </button>{" "}
                  <button type="button" className="ppl-btn" onClick={() => setForgetting(false)}>
                    Keep them
                  </button>
                </section>
              )}

              {dossier && (asked || dossier.status === "researched") && (
                <section className="content-section" aria-label="Dossier">
                  <h2 className="wiki-list-heading">Dossier</h2>
                  <p className="lead">
                    {dossier.facts.length + dossier.uncertain.length + dossier.promises.length === 0
                      ? asked && dossier.status !== "researched"
                        ? "Looking them up. This fills in shortly."
                        : "Nothing known yet."
                      : "Read-only. Made from your mail and calendar."}
                  </p>
                  {dossier.facts.length > 0 && (
                    <ul>
                      {dossier.facts.map((f: any, i: any) => (
                        <li key={`${i}-${f}`}>{f}</li>
                      ))}
                    </ul>
                  )}
                  {dossier.promises.length > 0 && (
                    <>
                      <h3 className="wiki-list-heading">Promises found in your mail</h3>
                      <ul>
                        {dossier.promises.map((f: any, i: any) => (
                          <li key={`${i}-${f}`}>{f}</li>
                        ))}
                      </ul>
                    </>
                  )}
                  {dossier.uncertain.length > 0 && (
                    <>
                      <h3 className="wiki-list-heading">Not sure about</h3>
                      <ul>
                        {dossier.uncertain.map((f: any, i: any) => (
                          <li key={`${i}-${f}`}>{f}</li>
                        ))}
                      </ul>
                    </>
                  )}
                </section>
              )}

              <section className="content-section" aria-label="Your story page">
                <h2 className="wiki-list-heading">About</h2>
                {person.page ? (
                  <>
                    {person.page.summary && <p className="lead">{person.page.summary}</p>}
                    {person.page.sections.map((s) => (
                      <div key={s.heading} className="ppl-section">
                        <h3 className="wiki-list-heading">{s.heading}</h3>
                        <Prose text={s.markdown} />
                      </div>
                    ))}
                  </>
                ) : (
                  <p className="empty">Your Pemble hasn&apos;t written about them yet.</p>
                )}
              </section>

              <section className="content-section" aria-label="Threads">
                <h2 className="wiki-list-heading">Threads with {person.name}</h2>
                {person.threads.length === 0 && <p className="empty">No threads with them yet.</p>}
                <ul className="content-rows">
                  {person.threads.map((t) => (
                    <li key={t.id}>
                      <button type="button" className="content-row" onClick={() => go({ name: "job", id: t.id })}>
                        <span className="content-row-title">{t.title}</span>
                        <span className="content-row-meta">
                          {t.status} · {timeAgo(t.updatedAt, Date.now())}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
              <AnimatePresence>
                {inviting && <InviteDialog key="invite" onClose={() => setInviting(false)} />}
              </AnimatePresence>
            </>
          )}
        </div>
      )}
    </WikiFrame>
  );
}

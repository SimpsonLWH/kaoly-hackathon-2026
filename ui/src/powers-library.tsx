import { useState } from "react";
import { powers } from "./powers-api";
import { BUNDLE_ADDS_HELP, browserTimeZone, bundleAddsText, DEFAULT_TIME, modeLabel, validTime } from "./powers-logic";
import { Empty, errorText, Problem, useLoad } from "./powers-parts";
import type { LibraryRoutine, Share } from "./powers-types";
import { go } from "./router";
import { Button } from "./ui";

// The library: routines Split keeps up to date, and what's shared with this owner or into Explore.
// Installing copies the routine into the owner's own list. The time is in the owner's time zone.

/** Two pages: Shared with me, and Explore (the stock packs first, then what others shared). */
export function PowersLibrary({ part }: { part: "shared" | "explore" }) {
  if (part === "shared") return <SharedList title="Shared with you" kind="withMe" />;
  return (
    <>
      <StockLibrary />
      <SharedList title="Explore" kind="explore" />
    </>
  );
}

function StockLibrary() {
  const list = useLoad(() => powers.library(), "library");
  const [open, setOpen] = useState<string | null>(null);
  const [time, setTime] = useState(DEFAULT_TIME);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [done, setDone] = useState<{ id: string; text: string } | null>(null);
  const routines = list.data?.routines ?? [];

  async function install(item: LibraryRoutine) {
    if (!validTime(time)) return setProblem("Use a time like 07:30.");
    setBusy(true);
    setProblem(null);
    try {
      await powers.installLibrary(item.id, { timeZone: browserTimeZone(), time });
      setDone({ id: item.id, text: `${item.title} is in your routines.` });
      setOpen(null);
    } catch (err) {
      setProblem(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  const groups = new Map<string, LibraryRoutine[]>();
  for (const r of routines) groups.set(r.group, [...(groups.get(r.group) ?? []), r]);

  return (
    <section className="powers-section" aria-labelledby="powers-library-title">
      <div className="powers-section-head">
        <h2 id="powers-library-title">Library</h2>
      </div>
      <p className="powers-help">
        Ready-made routines that Pemblo keeps up to date. Each one is copied to your routines when you add it.
      </p>
      <Problem text={list.error ?? problem} />
      {done && (
        <p className="powers-notice" role="status">
          {done.text}
        </p>
      )}
      {!list.data && !list.error && <p className="empty">Loading…</p>}
      {list.data && routines.length === 0 && (
        <Empty
          line="The library is empty right now. Write a routine of your own in the meantime."
          action="New routine"
          onAction={() => go({ name: "powers", tab: "routines" })}
        />
      )}
      {[...groups.entries()].map(([group, items]) => (
        <div key={group} className="powers-group">
          <h3 className="powers-label">{group}</h3>
          <ul className="powers-list">
            {items.map((item) => (
              <li key={item.id} className="powers-card powers-library-item">
                <p className="row-title">{item.title}</p>
                <p className="powers-approval-text">{item.summary}</p>
                <p className="row-detail">{modeLabel(item.mode)}</p>
                {open === item.id ? (
                  <div className="powers-actions powers-install">
                    <label className="powers-field powers-time">
                      <span>Time</span>
                      <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
                    </label>
                    <p className="powers-help">Runs at this time in {browserTimeZone()}.</p>
                    <Button kind="primary" disabled={busy} onClick={() => void install(item)}>
                      {busy ? "Adding…" : "Add routine"}
                    </Button>
                    <Button kind="glass" disabled={busy} onClick={() => setOpen(null)}>
                      Cancel
                    </Button>
                  </div>
                ) : (
                  <div className="powers-actions">
                    <Button
                      kind="glass"
                      onClick={() => {
                        setDone(null);
                        setOpen(item.id);
                      }}
                    >
                      Install
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

function SharedList({ title, kind }: { title: string; kind: "withMe" | "explore" }) {
  const list = useLoad(() => powers.shared(), "shared");
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const items: Share[] = list.data?.[kind] ?? [];
  const id = kind === "withMe" ? "powers-shared-with-me" : "powers-explore";
  // A bundle shows what it adds and waits for a confirm; a single routine or skill installs straight away.
  const [previewing, setPreviewing] = useState<string | null>(null);

  async function install(item: Share, confirmed = false) {
    if (item.kind === "bundle" && !confirmed) {
      setDone(null);
      setPreviewing(item.id);
      return;
    }
    setBusy(item.id);
    setProblem(null);
    try {
      const result = await powers.installShared(item.id, item.kind === "bundle" ? { confirm: true } : undefined);
      if (result.bundle) setDone(`${item.name} is in your routines and skills. ${BUNDLE_ADDS_HELP}`);
      else setDone(result.skill ? `${item.name} is in your skills.` : `${item.name} is in your routines.`);
      setPreviewing(null);
    } catch (err) {
      setProblem(errorText(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="powers-section" aria-labelledby={id}>
      <div className="powers-section-head">
        <h2 id={id}>{title}</h2>
      </div>
      <Problem text={list.error ?? problem} />
      {done && (
        <p className="powers-notice" role="status">
          {done}
        </p>
      )}
      {!list.data && !list.error && <p className="empty">Loading…</p>}
      {list.data &&
        items.length === 0 &&
        (kind === "withMe" ? (
          <Empty
            line="Nothing has been shared with you yet. Routines and skills your team shares show up here."
            action="Share one of yours"
            onAction={() => go({ name: "powers", tab: "routines" })}
          />
        ) : (
          <Empty
            line="Explore is empty. Share a routine or skill of yours to start it."
            action="Share one of yours"
            onAction={() => go({ name: "powers", tab: "routines" })}
          />
        ))}
      {items.length > 0 && (
        <ul className="powers-list">
          {items.map((item) => (
            <li key={item.id} className="powers-list-item powers-shared-item">
              <span>
                <span className="row-title">{item.name}</span>
                <span className="row-detail">
                  {item.kind === "bundle" ? "Bundle" : item.kind === "skill" ? "Skill" : "Routine"} · From{" "}
                  {item.fromOwner} · Version {item.version}
                </span>
                {item.kind === "bundle" && previewing === item.id && item.contents && (
                  <span className="powers-preview">
                    <span className="row-detail">{bundleAddsText(item.contents)}</span>
                    <span className="powers-help">{BUNDLE_ADDS_HELP}</span>
                  </span>
                )}
              </span>
              {item.kind === "bundle" && previewing === item.id ? (
                <span className="powers-actions">
                  <Button kind="primary" disabled={busy === item.id} onClick={() => void install(item, true)}>
                    {busy === item.id ? "Adding…" : "Add bundle"}
                  </Button>
                  <Button kind="glass" disabled={busy === item.id} onClick={() => setPreviewing(null)}>
                    Cancel
                  </Button>
                </span>
              ) : (
                <Button kind="glass" disabled={busy === item.id} onClick={() => void install(item)}>
                  {busy === item.id ? "Adding…" : "Install"}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

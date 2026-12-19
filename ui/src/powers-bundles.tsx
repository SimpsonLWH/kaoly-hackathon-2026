import { useState } from "react";
import { powers } from "./powers-api";
import { BUNDLE_ADDS_HELP, type BundleForm, bundleBody, bundleCountText, bundleFormProblem } from "./powers-logic";
import { Confirm, Empty, errorText, Problem, useLoad } from "./powers-parts";
import type { Bundle } from "./powers-types";
import { go } from "./router";
import { Button } from "./ui";

// Bundles: routines and skills grouped under one name, shared with your team or Explore in one go.
// Teammates see what a bundle adds before they add it, and its routines start off.

export function PowersBundles() {
  const list = useLoad(() => powers.bundles(), "bundles");
  const [editing, setEditing] = useState<Bundle | "new" | null>(null);

  if (editing) {
    return (
      <BundleEditor
        bundle={editing === "new" ? null : editing}
        onDone={() => {
          setEditing(null);
          list.reload();
        }}
      />
    );
  }

  return (
    <section className="powers-section" aria-labelledby="powers-bundles-title">
      <div className="powers-section-head">
        <h2 id="powers-bundles-title">Bundles</h2>
        <Button kind="primary" onClick={() => setEditing("new")}>
          New bundle
        </Button>
      </div>
      <p className="powers-help">
        Group routines and skills under one name, then share the bundle with your team in one go.
      </p>
      <Problem text={list.error} />
      {!list.data && !list.error && <p className="empty">Loading…</p>}
      {list.data && list.data.bundles.length === 0 && (
        <Empty
          line="No bundles yet. Pick the routines and skills that go together, and give them a name."
          action="New bundle"
          onAction={() => setEditing("new")}
        />
      )}
      {list.data && list.data.bundles.length > 0 && (
        <ul className="powers-list">
          {list.data.bundles.map((b) => (
            <BundleRow key={b.id} bundle={b} onEdit={() => setEditing(b)} onChanged={list.reload} />
          ))}
        </ul>
      )}
    </section>
  );
}

function BundleRow({ bundle, onEdit, onChanged }: { bundle: Bundle; onEdit: () => void; onChanged: () => void }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function share(to: "team" | "explore") {
    setBusy(true);
    setProblem(null);
    setNotice(null);
    try {
      const { shared } = await powers.shareBundle(bundle.id, to);
      setNotice(
        to === "team"
          ? `Shared with ${shared.count} ${shared.count === 1 ? "teammate" : "teammates"}. They see what it adds before they add it.`
          : "Published to Explore.",
      );
    } catch (err) {
      setProblem(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    setProblem(null);
    try {
      await powers.deleteBundle(bundle.id);
      onChanged();
    } catch (err) {
      setProblem(errorText(err));
      setDeleting(false);
    } finally {
      setBusy(false);
    }
  }

  const contents = [...bundle.routines.map((r) => r.name), ...bundle.skills.map((s) => s.name)].join(", ");

  return (
    <li className="powers-card powers-bundle-row">
      <p className="row-title">{bundle.name}</p>
      {bundle.description && <p className="powers-approval-text">{bundle.description}</p>}
      <p className="row-detail">
        {bundleCountText(bundle.routines.length, bundle.skills.length)}
        {contents && ` · ${contents}`}
      </p>
      <Problem text={problem} />
      {notice && (
        <p className="powers-notice" role="status">
          {notice}
        </p>
      )}
      {deleting ? (
        <Confirm
          message="Delete this bundle? Its routines and skills stay where they are."
          action="Delete bundle"
          busy={busy}
          onConfirm={() => void remove()}
          onCancel={() => setDeleting(false)}
        />
      ) : (
        <div className="powers-actions">
          <Button kind="glass" disabled={busy} onClick={() => void share("team")}>
            Share with team
          </Button>
          <Button kind="glass" disabled={busy} onClick={() => void share("explore")}>
            Publish to Explore
          </Button>
          <Button kind="glass" disabled={busy} onClick={onEdit}>
            Edit
          </Button>
          <Button kind="glass" disabled={busy} onClick={() => setDeleting(true)}>
            Delete
          </Button>
        </div>
      )}
    </li>
  );
}

// Pick the routines and skills, then name the bundle. Editing keeps the same bundle.
function BundleEditor({ bundle, onDone }: { bundle: Bundle | null; onDone: () => void }) {
  const routines = useLoad(() => powers.routines(), "routines");
  const skills = useLoad(() => powers.skills(), "skills");
  const [form, setForm] = useState<BundleForm>(() =>
    bundle
      ? {
          name: bundle.name,
          description: bundle.description,
          routines: bundle.routines.map((r) => r.id),
          skills: bundle.skills.map((s) => s.id),
        }
      : { name: "", description: "", routines: [], skills: [] },
  );
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  function toggle(kind: "routines" | "skills", id: string) {
    setForm((f) => ({ ...f, [kind]: f[kind].includes(id) ? f[kind].filter((x) => x !== id) : [...f[kind], id] }));
  }

  async function save() {
    const bad = bundleFormProblem(form);
    if (bad) return setProblem(bad);
    setBusy(true);
    setProblem(null);
    try {
      if (bundle) await powers.updateBundle(bundle.id, bundleBody(form));
      else await powers.createBundle(bundleBody(form));
      onDone();
    } catch (err) {
      setProblem(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  const nothingToPick = routines.data?.routines.length === 0 && skills.data?.skills.length === 0;

  return (
    <section className="powers-section" aria-labelledby="powers-bundle-edit-title">
      <div className="powers-section-head">
        <h2 id="powers-bundle-edit-title">{bundle ? "Edit bundle" : "New bundle"}</h2>
      </div>
      <Problem text={routines.error ?? skills.error ?? problem} />
      <label className="powers-field">
        <span>Name</span>
        <input value={form.name} maxLength={80} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      </label>
      <label className="powers-field">
        <span>What it's for (optional)</span>
        <input
          value={form.description}
          maxLength={500}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
      </label>
      {nothingToPick && (
        <Empty
          line="You have no routines or skills yet. Make one first, then come back to group it."
          action="Go to routines"
          onAction={() => go({ name: "powers", tab: "routines" })}
        />
      )}
      {routines.data && routines.data.routines.length > 0 && (
        <fieldset className="powers-group">
          <legend className="powers-label">Routines</legend>
          {routines.data.routines.map((r) => (
            <label key={r.id} className="powers-check">
              <input type="checkbox" checked={form.routines.includes(r.id)} onChange={() => toggle("routines", r.id)} />
              <span>{r.name}</span>
            </label>
          ))}
        </fieldset>
      )}
      {skills.data && skills.data.skills.length > 0 && (
        <fieldset className="powers-group">
          <legend className="powers-label">Skills</legend>
          {skills.data.skills.map((s) => (
            <label key={s.id} className="powers-check">
              <input type="checkbox" checked={form.skills.includes(s.id)} onChange={() => toggle("skills", s.id)} />
              <span>{s.name}</span>
            </label>
          ))}
        </fieldset>
      )}
      <p className="powers-help">{BUNDLE_ADDS_HELP}</p>
      <div className="powers-actions">
        <Button kind="primary" disabled={busy} onClick={() => void save()}>
          {busy ? "Saving…" : "Save bundle"}
        </Button>
        <Button kind="glass" disabled={busy} onClick={onDone}>
          Cancel
        </Button>
      </div>
    </section>
  );
}

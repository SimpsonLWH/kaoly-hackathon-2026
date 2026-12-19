import { useRef, useState } from "react";
import { askConfirm } from "./dialogs";
import { TIcon } from "./glyphs";
import { goneLine, isGone } from "./gone";
import { PopupMenu } from "./popup-menu";
import { powers } from "./powers-api";
import { SKILL_FILE_TYPES, skillFileAccepted, updatedText, validSkillName } from "./powers-logic";
import { DisplayMenu, StatusMenu } from "./powers-menus";
import { errorText, Problem, useLoad } from "./powers-parts";
import type { Skill } from "./powers-types";
import { type Layout, readChoice, type SkillSort, type StatusFilter, sortSkills, writeChoice } from "./powers-view";
import { Button } from "./ui";

// Skills: text the agent reads when a task matches its description. Made by hand, or uploaded as a
// SKILL.md file or a zip of text files.

const SKILL_SORT_KEY = "powers.skills.sort";
const SKILL_LAYOUT_KEY = "powers.skills.layout";
const SKILL_SORTS: { value: SkillSort; label: string }[] = [
  { value: "name", label: "Name" },
  { value: "updated", label: "Recently updated" },
];

export function PowersSkills() {
  const list = useLoad(() => powers.skills(), "skills");
  const [writing, setWriting] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<"all" | "personal">("all");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [sort, setSort] = useState<SkillSort>(() => readChoice(SKILL_SORT_KEY, ["name", "updated"], "name"));
  const [layout, setLayout] = useState<Layout>(() => readChoice(SKILL_LAYOUT_KEY, ["list", "card"], "list"));
  const file = useRef<HTMLInputElement>(null);

  async function upload(picked: File | undefined) {
    if (!picked) return;
    setProblem(null);
    setNotice(null);
    if (!skillFileAccepted(picked.name)) {
      setProblem(`That file type isn't allowed. Use ${SKILL_FILE_TYPES.join(", ")}.`);
      return;
    }
    setBusy(true);
    try {
      const { skill } = await powers.uploadSkill(picked);
      setNotice(`Added ${skill.name}.`);
      list.reload();
    } catch (err) {
      setProblem(errorText(err));
    } finally {
      setBusy(false);
      if (file.current) file.current.value = "";
    }
  }

  async function share(skill: Skill) {
    setBusy(true);
    setProblem(null);
    try {
      await powers.shareSkill(skill.id);
      setNotice(`${skill.name} is shared to Explore.`);
    } catch (err) {
      // Deleted elsewhere: say so once and show the list as it is now.
      if (isGone(err)) {
        setProblem(goneLine("skill"));
        list.reload();
      } else setProblem(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove(skill: Skill) {
    setBusy(true);
    setProblem(null);
    try {
      await powers.deleteSkill(skill.id);
      list.reload();
    } catch (err) {
      // Already gone: that's what was asked for, so the list just catches up.
      if (isGone(err)) list.reload();
      else setProblem(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  // Every skill in Split is in use: there is no switch to turn one off yet. So Enabled lists them all,
  // and Disabled is empty and says why.
  const all = list.data?.skills ?? [];
  const q = query.trim().toLowerCase();
  const shown =
    status === "disabled"
      ? []
      : sortSkills(all, sort).filter(
          (s) => !q || s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q),
        );

  async function confirmRemove(skill: Skill) {
    if (
      await askConfirm({
        title: `Delete ${skill.name}?`,
        body: "Your Pemble stops using it.",
        confirmLabel: "Delete",
        danger: true,
      })
    )
      await remove(skill);
  }

  return (
    <section className="powers-section" aria-labelledby="powers-skills-title">
      <h2 id="powers-skills-title">Skills</h2>
      <div className="pw-toolbar">
        <div className="pw-search">
          <TIcon name="search" size={16} />
          <input
            type="search"
            aria-label="Search skills"
            placeholder="Search skills"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <Button kind="secondary" disabled={busy} onClick={() => file.current?.click()}>
          <TIcon name="share" size={16} /> Upload
        </Button>
        <Button kind="primary" disabled={busy} onClick={() => setWriting((w) => !w)}>
          <TIcon name="plus" size={14} /> {writing ? "Close" : "Create"}
        </Button>
        <input
          ref={file}
          type="file"
          accept={SKILL_FILE_TYPES.join(",")}
          hidden
          aria-label="Skill file"
          onChange={(e) => void upload(e.target.files?.[0])}
        />
      </div>
      {writing && (
        <SkillForm
          onSaved={(name) => {
            setWriting(false);
            setNotice(`Added ${name}.`);
            list.reload();
          }}
        />
      )}

      <div className="pw-filters">
        <div className="pw-tabs" role="tablist" aria-label="Skill owners">
          {/* Every skill here is one you made or uploaded, so All and Personal hold the same list. */}
          <button
            type="button"
            role="tab"
            aria-selected={scope === "all"}
            className={scope === "all" ? "on" : ""}
            onClick={() => setScope("all")}
          >
            All
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={scope === "personal"}
            className={scope === "personal" ? "on" : ""}
            onClick={() => setScope("personal")}
          >
            Personal
          </button>
        </div>
        <div className="pw-filter-end">
          <StatusMenu label="Filter skills by status" value={status} onChange={setStatus} />
          <DisplayMenu
            label="Skill display"
            sorts={SKILL_SORTS}
            sort={sort}
            layout={layout}
            onSort={(v) => {
              setSort(v);
              writeChoice(SKILL_SORT_KEY, v);
            }}
            onLayout={(v) => {
              setLayout(v);
              writeChoice(SKILL_LAYOUT_KEY, v);
            }}
          />
        </div>
      </div>

      <Problem text={problem} />
      {notice && (
        <p className="powers-notice" role="status">
          {notice}
        </p>
      )}
      <Problem text={list.error} />
      {!list.data && !list.error && <p className="pw-none">Loading…</p>}
      {list.data && all.length === 0 && (
        <p className="pw-empty-box">No skills yet. Create one or upload a SKILL.md or .zip archive.</p>
      )}
      {list.data && all.length > 0 && shown.length === 0 && (
        <p className="pw-none">
          {status === "disabled"
            ? "No disabled skills. Skills can't be switched off yet, so every skill is in use."
            : `No matches for “${query.trim()}”.`}
        </p>
      )}
      {shown.length > 0 && (
        <ul className={layout === "card" ? "pw-cards" : "pw-rows"}>
          {shown.map((s) => (
            <li key={s.id} className={layout === "card" ? "pw-card" : "pw-row"}>
              <span className="pw-tile" style={{ background: "rgb(79, 184, 107)" }} aria-hidden="true">
                <TIcon name="book" size={20} stroke={1.9} />
              </span>
              <div className="pw-row-main">
                <span className="pw-row-title">{s.name}</span>
                <span className="pw-row-desc">
                  {s.description || "No description yet."} · {updatedText(s.updatedAt, Date.now())}
                  {s.files.length > 0 && ` · ${s.files.length} ${s.files.length === 1 ? "file" : "files"}`}
                </span>
              </div>
              <div className="pw-row-end">
                <PopupMenu
                  label={`Actions for ${s.name}`}
                  triggerClass="pw-more"
                  className="pw-row-menu"
                  width={200}
                  trigger={<TIcon name="more" size={16} />}
                  groups={[
                    { rows: [{ label: "Share", onSelect: () => void share(s) }] },
                    { rows: [{ label: "Delete", danger: true, onSelect: () => void confirmRemove(s) }] },
                  ]}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function SkillForm({ onSaved }: { onSaved: (name: string) => void }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function save() {
    const trimmed = { name: name.trim(), description: description.trim(), body: body.trim() };
    if (!validSkillName(trimmed.name)) return setProblem("Use lower-case letters, numbers and hyphens for the name.");
    if (!trimmed.description) return setProblem("Say when the Pemble should use this skill.");
    if (!trimmed.body) return setProblem("Write what the Pemble should do.");
    setBusy(true);
    setProblem(null);
    try {
      await powers.createSkill(trimmed);
      onSaved(trimmed.name);
    } catch (err) {
      setProblem(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="powers-card powers-form"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <label className="powers-field">
        <span>Name</span>
        <input value={name} maxLength={64} placeholder="weekly-summary" onChange={(e) => setName(e.target.value)} />
      </label>
      <label className="powers-field">
        <span>When to use it</span>
        <input
          value={description}
          maxLength={300}
          placeholder="Use when someone asks for a weekly summary"
          onChange={(e) => setDescription(e.target.value)}
        />
      </label>
      <label className="powers-field">
        <span>What to do</span>
        <textarea rows={6} value={body} maxLength={20000} onChange={(e) => setBody(e.target.value)} />
      </label>
      <Problem text={problem} />
      <div className="powers-actions">
        <Button kind="primary" type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save skill"}
        </Button>
      </div>
    </form>
  );
}

import { useRef, useState } from "react";
import { type MyTeam, type TeamDetails, useTeamSettingsActions } from "./data/teams";
import { toast } from "./dialogs";
import { TIcon } from "./glyphs";
import { errorText } from "./settings-parts";
import { initialsOf } from "./team-members";
import { Button } from "./ui";

// The General card on Team settings: name, description, logo and colour, saved together (convex/teamSettings.ts).
// Someone who may not change the team sees the same facts as plain text.

export const TEAM_COLORS = [
  "#e0524f",
  "#ec8038",
  "#e5b53f",
  "#5cc16b",
  "#4fb5a9",
  "#4a83ea",
  "#8b5cf0",
  "#e0559a",
  "#4cb2d6",
  "#9ccc43",
] as const;
const COLOR_NAMES: Record<(typeof TEAM_COLORS)[number], string> = {
  "#e0524f": "Red",
  "#ec8038": "Orange",
  "#e5b53f": "Yellow",
  "#5cc16b": "Green",
  "#4fb5a9": "Teal",
  "#4a83ea": "Blue",
  "#8b5cf0": "Purple",
  "#e0559a": "Pink",
  "#4cb2d6": "Sky",
  "#9ccc43": "Lime",
};
export const DEFAULT_COLOR = TEAM_COLORS[3];

function colorName(c: string): string {
  return COLOR_NAMES[c as keyof typeof COLOR_NAMES] ?? "Custom";
}

/** A card's title and one line under it, inside the card. */
export function CardHead(props: { title: string; detail: string }) {
  return (
    <div className="team-card-head">
      <h3 className="team-card-title">{props.title}</h3>
      <p className="row-detail">{props.detail}</p>
    </div>
  );
}

export function TeamGeneral(props: { team: MyTeam; details: TeamDetails | undefined }) {
  const { team, details } = props;
  const canEdit = details?.abilities.includes("team.manage") ?? false;
  if (!details) return null;
  if (!canEdit) {
    return (
      <section className="settings-group" aria-label="General">
        <div className="team-card team-general">
          <CardHead title="General" detail="Basic information about this team." />
          <p className="team-general-name">{details.name}</p>
          {details.description ? <p className="row-detail">{details.description}</p> : null}
        </div>
      </section>
    );
  }
  return (
    <Editor key={`${details.name}|${details.description}|${details.color}|${details.logoUrl}`} {...{ team, details }} />
  );
}

function Editor(props: { team: MyTeam; details: TeamDetails }) {
  const { team, details } = props;
  const actions = useTeamSettingsActions();
  const file = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(details.name);
  const [description, setDescription] = useState(details.description ?? "");
  const [color, setColor] = useState<string>(details.color ?? DEFAULT_COLOR);
  const [logo, setLogo] = useState<{ id: string; url: string } | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const logoUrl = logo === undefined ? (details.logoUrl ?? null) : (logo?.url ?? null);
  const dirty =
    name.trim() !== details.name ||
    description.trim() !== (details.description ?? "") ||
    color !== (details.color ?? DEFAULT_COLOR) ||
    logo !== undefined;

  async function pick(f: File | undefined) {
    if (!f) return;
    setProblem(null);
    try {
      const id = await actions.uploadLogo(team.teamId, f);
      setLogo({ id, url: URL.createObjectURL(f) });
    } catch (err) {
      setProblem(errorText(err));
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!dirty || !name.trim()) return;
    setBusy(true);
    setProblem(null);
    try {
      await actions.update(team.teamId, {
        ...(name.trim() !== details.name ? { name: name.trim() } : {}),
        ...(description.trim() !== (details.description ?? "") ? { description: description.trim() } : {}),
        ...(color !== (details.color ?? DEFAULT_COLOR) ? { color } : {}),
        ...(logo !== undefined ? { logo: logo?.id ?? null } : {}),
      });
      toast("Saved");
    } catch (err) {
      setProblem(errorText(err));
    }
    setBusy(false);
  }

  return (
    <section className="settings-group" aria-label="General">
      <form className="team-card team-general" onSubmit={save}>
        <CardHead title="General" detail="Basic information about this team." />
        <label className="team-field">
          <span className="settings-label">Name</span>
          <input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} aria-label="Name" />
        </label>
        <label className="team-field">
          <span className="settings-label">Description</span>
          <textarea
            value={description}
            maxLength={300}
            rows={3}
            placeholder="What is this team for?"
            aria-label="Description"
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>
        <div className="team-general-look">
          <div className="team-field">
            <span className="settings-label">Team avatar</span>
            <div className="team-avatar-row">
              <span className="team-avatar" style={{ background: color }} aria-hidden="true">
                {logoUrl ? <img src={logoUrl} alt="" /> : initialsOf(name)}
              </span>
              <Button kind="glass" type="button" onClick={() => file.current?.click()}>
                <TIcon name="share" size={16} />
                Upload logo
              </Button>
              {logoUrl && (
                <Button kind="text" type="button" onClick={() => setLogo(null)}>
                  Remove
                </Button>
              )}
              <input
                ref={file}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                hidden
                aria-label="Logo file"
                onChange={(e) => {
                  void pick(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </div>
          </div>
          <div className="team-field">
            <span className="settings-label">Color</span>
            <div className="team-swatches" role="radiogroup" aria-label="Color">
              {TEAM_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={color === c}
                  aria-label={colorName(c)}
                  className="team-swatch"
                  style={{ background: c }}
                  onClick={() => setColor(c)}
                >
                  {color === c && <TIcon name="tick" size={16} />}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div>
          <Button kind="primary" type="submit" disabled={!dirty || !name.trim() || busy}>
            Save
          </Button>
        </div>
        {problem && (
          <p className="problem" role="alert">
            {problem}
          </p>
        )}
      </form>
    </section>
  );
}

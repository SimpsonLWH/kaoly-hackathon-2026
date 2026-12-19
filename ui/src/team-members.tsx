import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from "react";
import {
  type MyTeam,
  mayRemove,
  ROLE_LABEL,
  type TeamMember,
  useMyUserId,
  useTeamActions,
  useTeamView,
} from "./data/teams";
import { askConfirm } from "./dialogs";
import { TIcon } from "./glyphs";
import { type MenuRow, PopupMenu } from "./popup-menu";
import { errorText } from "./settings-parts";
import { leaveConfirm } from "./team-leave";
import { Button } from "./ui";

// Members: everyone on the team in a table (person, email, role), with Invite above it. The row menu holds what the person
// may do to that row: make an admin, hand over the team, remove, or leave.

export function initialsOf(name: string | null | undefined): string {
  const parts = (name ?? "").split(/[\s@.]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts[1]?.[0] ?? "") : "")).toUpperCase() || "?";
}

/** Splits what was typed into email addresses: commas, spaces or new lines between them, none twice. */
export function parseEmails(text: string): string[] {
  return [
    ...new Set(
      text
        .split(/[\s,;]+/)
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean),
    ),
  ];
}

export function TeamMembers(props: { team: MyTeam; headerAction?: ReactNode }) {
  const { team } = props;
  const { details, members, invites, canInvite } = useTeamView(team.teamId);
  const me = useMyUserId();
  const actions = useTeamActions();
  const [open, setOpen] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const owner = team.role === "owner";

  async function run(go: () => Promise<unknown>) {
    setProblem(null);
    try {
      await go();
    } catch (err) {
      setProblem(errorText(err));
    }
  }

  function rowsFor(m: TeamMember): MenuRow[] {
    const who = m.name ?? m.email ?? "them";
    const rows: MenuRow[] = [];
    const mine = m.userId === me;
    if (owner && !mine && m.role !== "owner") {
      rows.push({
        label: m.role === "admin" ? "Make a member" : "Make an admin",
        onSelect: () => void run(() => actions.setRole(team.teamId, m.userId, m.role === "admin" ? "member" : "admin")),
      });
      rows.push({
        label: "Make owner",
        onSelect: async () => {
          const ok = await askConfirm({
            title: `Make ${who} the owner?`,
            body: "You'll become an admin. Only an owner can delete the team or change roles.",
            confirmLabel: "Make owner",
            danger: true,
          });
          if (ok) await run(() => actions.transfer(team.teamId, m.userId));
        },
      });
    }
    if (
      mine &&
      !(owner && (members?.length ?? 0) > 1 && !members?.some((x) => x.userId !== me && x.role === "owner"))
    ) {
      rows.push({
        label: "Leave the team",
        danger: true,
        onSelect: async () => {
          const ok = await askConfirm(leaveConfirm(members !== undefined && members.length <= 1));
          if (ok) await run(() => actions.leave(team.teamId));
        },
      });
    }
    if (me !== undefined && mayRemove(team.role, me, m)) {
      rows.push({
        label: "Remove from the team",
        danger: true,
        onSelect: async () => {
          const ok = await askConfirm({
            title: `Remove ${who}?`,
            body: "They stop seeing what the team knows from the next time they look.",
            confirmLabel: "Remove",
            danger: true,
          });
          if (ok) await run(() => actions.remove(team.teamId, m.userId));
        },
      });
    }
    return rows;
  }

  return (
    <>
      <div className="team-members-head">
        <div>
          <h1 className="team-page-title">Members</h1>
          <p className="team-lede">
            People who have access to this team.
            {details ? ` ${details.memberCount} of ${details.maxMembers}.` : ""}
          </p>
        </div>
        {(canInvite || props.headerAction) && (
          <div className="team-members-actions">
            {canInvite && (
              <Button kind="primary" onClick={() => setOpen(true)}>
                <TIcon name="userPlus" size={16} /> Invite
              </Button>
            )}
            {props.headerAction}
          </div>
        )}
      </div>
      {open && (
        <InviteDialog
          onClose={() => setOpen(false)}
          onSend={async (emails, role) => {
            const failed: { email: string; reason: string }[] = [];
            for (const email of emails) {
              try {
                await actions.invite(team.teamId, email, role);
              } catch (err) {
                failed.push({ email, reason: errorText(err) });
              }
            }
            if (failed.length === 0) setOpen(false);
            return failed;
          }}
          canAdmin={owner}
        />
      )}
      {members === undefined ? (
        <p className="empty">Loading…</p>
      ) : (
        <table className="team-table">
          <thead>
            <tr>
              <th scope="col">Member</th>
              <th scope="col" className="team-col-email">
                Email
              </th>
              <th scope="col">Role</th>
              <th scope="col">
                <span className="visually-hidden">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {members.map((m) => {
              const rows = rowsFor(m);
              const who = m.name ?? m.email ?? "Someone";
              return (
                <tr key={m.userId}>
                  <td>
                    <span className="team-who">
                      <span className="team-avatar small" aria-hidden="true">
                        {initialsOf(m.name ?? m.email)}
                      </span>
                      {who}
                      {m.userId === me ? " (you)" : ""}
                    </span>
                  </td>
                  <td className="team-col-email">{m.email}</td>
                  <td>
                    <span className="team-role">
                      {m.role === "owner" && <TIcon name="crown" size={12} />}
                      {(m as TeamMember & { roleLabel?: string }).roleLabel ?? ROLE_LABEL[m.role]}
                    </span>
                  </td>
                  <td className="team-actions">
                    {rows.length > 0 && (
                      <PopupMenu
                        label={`Options for ${who}`}
                        trigger={<TIcon name="more" size={16} />}
                        groups={[{ rows }]}
                      />
                    )}
                  </td>
                </tr>
              );
            })}
            {invites?.map((i) => (
              <tr key={i.inviteId} className="team-invited">
                <td>
                  <span className="team-who">
                    <span className="team-avatar small" aria-hidden="true">
                      {initialsOf(i.email)}
                    </span>
                    Invited
                  </span>
                </td>
                <td className="team-col-email">{i.email}</td>
                <td>
                  <span className="team-role">{ROLE_LABEL[i.role]}</span>
                </td>
                <td className="team-actions">
                  <Button
                    kind="text"
                    onClick={async () => {
                      const ok = await askConfirm({
                        title: `Cancel the invitation to ${i.email}?`,
                        body: "They won't be able to join with it.",
                        confirmLabel: "Cancel invitation",
                        danger: true,
                      });
                      if (ok) await run(() => actions.revoke(i.inviteId));
                    }}
                    label={`Cancel the invitation to ${i.email}`}
                  >
                    Cancel
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </>
  );
}

/** Invite as a dialog: focus starts in the field, Tab stays inside, Escape closes. Addresses that went through leave the field; failed ones stay with the reason. */
function InviteDialog(props: {
  canAdmin: boolean;
  onClose: () => void;
  onSend: (emails: string[], role: "admin" | "member") => Promise<{ email: string; reason: string }[]>;
}) {
  const [text, setText] = useState("");
  const [role, setRole] = useState<"admin" | "member">("member");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<{ email: string; reason: string }[]>([]);
  const box = useRef<HTMLFormElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const emails = parseEmails(text);
  useEffect(() => field.current?.focus(), []);
  const onKey = (e: KeyboardEvent<HTMLFormElement>) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      if (!busy) props.onClose();
      return;
    }
    if (e.key !== "Tab") return;
    const items = [...(box.current?.querySelectorAll<HTMLElement>("input, select, button:not(:disabled)") ?? [])];
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) return;
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: a click on the dimmed backdrop closes the dialog; Escape and the Close button do it for the keyboard
    // biome-ignore lint/a11y/useKeyWithClickEvents: Escape and the Close button are the keyboard routes (the form handles keys)
    <div className="app-scrim" onClick={() => !busy && props.onClose()}>
      <form
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-label="Invite member"
        className="app-dialog team-invite-dialog"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={onKey}
        onSubmit={async (e) => {
          e.preventDefault();
          if (emails.length === 0 || busy) return;
          setBusy(true);
          const left = await props.onSend(emails, props.canAdmin ? role : "member");
          setBusy(false);
          setFailed(left);
          setText(left.map((f) => f.email).join(", "));
        }}
      >
        <button type="button" className="team-invite-x" aria-label="Close" onClick={props.onClose} disabled={busy}>
          <TIcon name="close" size={16} />
        </button>
        <h2 className="app-dialog-title">Invite member</h2>
        <p className="team-lede-inline">Send an invitation to join this team.</p>
        <label className="team-invite-field">
          <span>Email addresses</span>
          <input
            ref={field}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="alice@example.com, bob@example.com"
          />
          <small>Separate email addresses with commas.</small>
        </label>
        {failed.length > 0 && (
          <ul className="problem team-problem-list" role="alert">
            {failed.map((f) => (
              <li key={f.email}>
                {f.email}: {f.reason}
              </li>
            ))}
          </ul>
        )}
        {props.canAdmin && (
          <label className="team-invite-field">
            <span>Role</span>
            <select value={role} onChange={(e) => setRole(e.target.value as "admin" | "member")}>
              <option value="member">Member</option>
              <option value="admin">Admin</option>
            </select>
            <small>Admins can remove members and change roles.</small>
          </label>
        )}
        <div className="app-dialog-actions">
          <button type="button" className="app-dialog-cancel" onClick={props.onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="app-dialog-confirm" disabled={busy || emails.length === 0}>
            Send invitations
          </button>
        </div>
      </form>
    </div>
  );
}

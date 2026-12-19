import { useMutation, useQueries, useQuery } from "./backend/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "./backend/api";
import { mascotUrl } from "./agent-accent";
import type { FaceKey } from "./agent-mood";
import { TIcon } from "./glyphs";
import { type Person, useGroup, useTeammates } from "./group-chat";
import { plainError } from "./request";
import "./thread-people.css";

// The header people controls: the avatar stack opens the Participants popover, "Add" opens the
// recipient search. "+ Add" in the Participants popover opens the same search. Both popovers close
// on an outside click or Escape. The people come from Convex (convex/threadMembers.ts, the same group chat the details card shows); where
// group chats are off for the person, or the thread cannot be one, the server refuses and nothing here shows.

type Panel = "participants" | "picker" | null;

function errorText(err: unknown): string {
  return plainError(err, "Something went wrong. Try again.");
}

/** "Charles Adams" → "CA", "Akshat" → "A": the first letters of the first and last words, as the reference's avatars. */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const first = words[0]?.[0] ?? "";
  const last = words.length > 1 ? (words[words.length - 1]?.[0] ?? "") : "";
  return `${first}${last}`.toUpperCase();
}

function Initial({ name }: { name: string }) {
  return (
    <span className="pp-initial" aria-hidden="true">
      {initials(name)}
    </span>
  );
}

/** The crown on the owner's pill. */
function Crown() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 8l4.5 4L12 6l4.5 6L21 8l-2 11H5L3 8z" />
    </svg>
  );
}

export function ThreadPeople({
  threadId,
  agentName,
  agentSlug,
  face,
}: {
  threadId: string;
  agentName: string;
  agentSlug: string;
  /** The employee this thread belongs to: their still face replaces the mascot. */
  face?: FaceKey | null;
}) {
  const [panel, setPanel] = useState<Panel>(null);
  const view = useGroup(threadId);
  const meId = (useQuery(api.users.me, {}) as { _id: string } | null | undefined)?._id;
  const root = useRef<HTMLDivElement>(null);
  const people: Person[] = view ? [view.creator, ...view.members] : [];
  const shown = (p: Person) => p.name ?? "Someone";

  // Outside click and Escape close whichever popover is open.
  useEffect(() => {
    if (!panel) return;
    const down = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setPanel(null);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPanel(null);
    };
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", down);
      document.removeEventListener("keydown", key);
    };
  }, [panel]);

  const toggle = (next: Exclude<Panel, null>) => setPanel((p) => (p === next ? null : next));

  // Nothing while the people load, or where the server says no.
  if (!view) return null;

  return (
    <div className="pp-root" ref={root}>
      <button
        type="button"
        className={`pp-stack${panel === "participants" ? " on" : ""}`}
        aria-label="Show everyone in this conversation"
        aria-expanded={panel === "participants"}
        onClick={() => toggle("participants")}
      >
        {/* Alone in the thread, the stack is your agent's tile, as the reference's; with others, their initials. */}
        {people.length === 1 && people[0]?.userId === meId ? (
          <span className="pp-stack-avatar pp-stack-agent">
            <img src={face ? `/faces/${face}.png` : mascotUrl(agentSlug)} alt="" />
          </span>
        ) : (
          people.slice(0, 3).map((p, i) => (
            <span key={p.userId} className="pp-stack-avatar" style={{ zIndex: 3 - i }}>
              <Initial name={shown(p)} />
            </span>
          ))
        )}
      </button>
      {view.isCreator && (
        <button
          type="button"
          className={`pp-add${panel === "picker" ? " on" : ""}`}
          aria-label="Add recipient"
          aria-expanded={panel === "picker"}
          onClick={() => toggle("picker")}
        >
          <span className="pp-add-label">Add</span>
          <svg
            className="pp-add-chev"
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path d="M6 9l6 6 6-6" />
          </svg>
          {/* A narrow header: a 28px "+" alone, as the reference's. */}
          <svg
            className="pp-add-plus"
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path d="M12 5v14M5 12h14" />
          </svg>
        </button>
      )}

      {panel === "participants" && (
        <div className="pp-pop" role="dialog" aria-label="People in this thread">
          <div className="pp-title">
            {people.length + view.invited.length === 1
              ? "1 participant"
              : `${people.length + view.invited.length} participants`}
          </div>
          <div className="pp-people">
            {people.map((p) => {
              const isMe = p.userId === meId;
              const isOwner = p.userId === view.creator.userId;
              return (
                <div className="pp-row" key={p.userId}>
                  <span className="pp-avatar">
                    <Initial name={shown(p)} />
                    {isMe && <img className="pp-badge" src={mascotUrl(agentSlug)} alt="" />}
                  </span>
                  <span className="pp-who">
                    <span className="pp-name">{shown(p)}</span>
                    {isMe && <span className="pp-agent">{agentName}</span>}
                  </span>
                  {isOwner && (
                    <span className="pp-owner">
                      <Crown />
                      Owner
                    </span>
                  )}
                  {view.isCreator && !isOwner && <RemoveButton threadId={threadId} person={p} />}
                </div>
              );
            })}
            {view.invited.map((p) => (
              <div className="pp-row" key={p.userId}>
                <span className="pp-avatar">
                  <Initial name={shown(p)} />
                </span>
                <span className="pp-who">
                  <span className="pp-name">{shown(p)}</span>
                  <span className="pp-agent">Invited</span>
                </span>
                {view.isCreator && <RemoveButton threadId={threadId} person={p} />}
              </div>
            ))}
          </div>
          <div className="pp-divider" />
          {view.isCreator && (
            <div className="pp-add-row">
              <button type="button" className="pp-add-full" onClick={() => setPanel("picker")}>
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path d="M12 5v14M5 12h14" />
                </svg>
                Add
              </button>
            </div>
          )}
        </div>
      )}

      {panel === "picker" && view.isCreator && (
        <Picker
          threadId={threadId}
          taken={new Set([view.creator, ...view.members, ...view.invited].map((p) => p.userId))}
          onAdded={() => setPanel(null)}
        />
      )}
    </div>
  );
}

function RemoveButton({ threadId, person }: { threadId: string; person: Person }) {
  const remove = useMutation(api.threadMembers.remove);
  return (
    <button
      type="button"
      className="pp-remove"
      aria-label={`Remove ${person.name ?? "this person"}`}
      onClick={() => void remove({ threadId: threadId as never, userId: person.userId as never }).catch(() => {})}
    >
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
      >
        <path d="M6 6l12 12M18 6L6 18" />
      </svg>
    </button>
  );
}

const MY_TEAMS = { teams: { query: api.teams.listMine, args: {} } };

/** Each of my teams with the people in it, so "Entire team" can add them all. */
function useTeamRosters(): { teamId: string; name: string; ids: string[] }[] {
  const mine = useQueries(MY_TEAMS) as Record<string, { teamId: string; name: string }[] | Error | undefined>;
  const teams = Array.isArray(mine.teams) ? mine.teams : [];
  const queries = useMemo(
    () =>
      Object.fromEntries(
        teams.map((t) => [t.teamId, { query: api.teams.members, args: { teamId: t.teamId as never } }]),
      ),
    [teams],
  );
  const byTeam = useQueries(queries) as Record<string, { userId: string }[] | Error | undefined>;
  return teams.map((t) => ({
    teamId: t.teamId,
    name: t.name,
    ids: Array.isArray(byTeam[t.teamId]) ? (byTeam[t.teamId] as { userId: string }[]).map((m) => m.userId) : [],
  }));
}

function Picker({ threadId, taken, onAdded }: { threadId: string; taken: Set<string>; onAdded: () => void }) {
  const [q, setQ] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const add = useMutation(api.threadMembers.add);
  const teammates = useTeammates(taken);
  const rosters = useTeamRosters();

  useEffect(() => {
    field.current?.focus();
  }, []);

  const needle = q.trim().toLowerCase();
  const shown = useMemo(
    () => (teammates ?? []).filter((p) => (p.name ?? "").toLowerCase().includes(needle)),
    [teammates, needle],
  );

  const pickTeam = async (ids: string[]) => {
    try {
      for (const userId of ids) {
        if (taken.has(userId) || !(teammates ?? []).some((t) => t.userId === userId)) continue;
        await add({ threadId: threadId as never, userId: userId as never });
      }
      onAdded();
    } catch (err) {
      setProblem(errorText(err));
    }
  };

  const pick = async (userId: string) => {
    try {
      await add({ threadId: threadId as never, userId: userId as never });
      onAdded();
    } catch (err) {
      setProblem(errorText(err));
    }
  };

  return (
    <div className="pp-pop pp-picker" role="dialog" aria-label="Add recipient">
      <label className="pp-search">
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-4-4" />
        </svg>
        <input
          ref={field}
          value={q}
          maxLength={120}
          placeholder="Search recipients or invite by email"
          aria-label="Search recipients or invite by email"
          onChange={(e) => {
            setQ(e.target.value);
            setProblem(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && shown[0]) {
              e.preventDefault();
              void pick(shown[0].userId);
            }
          }}
        />
      </label>
      <div className="pp-list">
        {!needle && rosters.some((t) => t.ids.some((id) => (teammates ?? []).some((m) => m.userId === id))) && (
          <>
            <div className="pp-group">Teams</div>
            {rosters
              .filter((t) => t.ids.some((id) => (teammates ?? []).some((m) => m.userId === id)))
              .map((t) => (
                <button type="button" className="pp-team" key={t.teamId} onClick={() => void pickTeam(t.ids)}>
                  <span className="pp-team-icon" aria-hidden="true">
                    <TIcon name="team" size={16} />
                  </span>
                  <span className="pp-team-text">
                    <span className="pp-team-line">
                      <span className="pp-option-name">{t.name}</span>
                      <span className="pp-team-tag">Entire team</span>
                    </span>
                    <span className="pp-team-desc">Add all current teammates to this thread</span>
                  </span>
                </button>
              ))}
          </>
        )}
        {shown.length > 0 && <div className="pp-group">People</div>}
        {shown.map((p) => (
          <button type="button" className="pp-option" key={p.userId} onClick={() => void pick(p.userId)}>
            <span className="pp-avatar">
              <Initial name={p.name ?? "?"} />
            </span>
            <span className="pp-option-name">{p.name}</span>
          </button>
        ))}
        {/* A search that finds no teammate (an address of someone who isn't one included) says so; there is no invite by email. */}
        {needle && shown.length === 0 && <p className="pp-empty">No one found</p>}
      </div>
      {problem && (
        <p className="pp-problem" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}

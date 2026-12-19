import { useMutation, useQueries } from "./backend/react";
import { useMemo, useState } from "react";
import { api } from "./backend/api";
import type { Id } from "./backend/data-model";
import { TIcon } from "./glyphs";
import { plainError } from "./request";
import { go } from "./router";

// For you: routines your teams share, as cards in the same list as the other suggestions. One tap adds the routine to your own
// routines (switched off, so nothing runs until you turn it on) and opens it. Hidden when the team routines backend is off.

interface MyTeam {
  teamId: Id<"teams">;
  name: string;
}
interface TeamRoutine {
  routineId: Id<"teamRoutines">;
  name: string;
  description: string;
  installable: boolean;
  createdByMe?: boolean;
}
interface Install {
  templateId: Id<"teamRoutines">;
}

type TeamOffer = { team: string; routine: TeamRoutine };
const NO_TEAMS: MyTeam[] = [];
const NO_QUERIES = {};
const MY_TEAMS = { teams: { query: api.teams.listMine, args: {} } };

/** The team routines you can add and don't have yet, each with its team's name. Empty while loading or when the feature is off. */
export function useTeamRoutineOffers(on: boolean): TeamOffer[] {
  // Off means no query fires at all: both backends refuse while the team flag is off.
  const mine = useQueries(on ? MY_TEAMS : NO_QUERIES) as Record<string, MyTeam[] | Error | undefined>;
  const teams = Array.isArray(mine.teams) ? mine.teams : NO_TEAMS;
  const queries = useMemo(
    () =>
      Object.fromEntries(
        teams.flatMap((t) => [
          [`r${t.teamId}`, { query: api.teamRoutines.list, args: { teamId: t.teamId } }],
          [`i${t.teamId}`, { query: api.teamRoutineInstalls.mine, args: { teamId: t.teamId } }],
        ]),
      ),
    [teams],
  );
  const found = useQueries(queries) as Record<string, TeamRoutine[] | Install[] | Error | undefined>;
  return teams.flatMap((t) => {
    const routines = found[`r${t.teamId}`];
    const installs = found[`i${t.teamId}`];
    // Until both answer, and when either refuses (the feature is off for you), nothing is offered.
    if (!Array.isArray(routines) || !Array.isArray(installs)) return [];
    const have = new Set((installs as Install[]).map((i) => i.templateId));
    return (routines as TeamRoutine[])
      .filter((r) => r.installable && !r.createdByMe && !have.has(r.routineId))
      .map((routine) => ({ team: t.name, routine }));
  });
}

/** A "From your team" group of cards, the same rows as the other For you suggestions. Nothing when there are none. */
export function TeamRoutineOffers({ offers }: { offers: TeamOffer[] }) {
  const install = useMutation(api.teamRoutineInstalls.install);
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  if (offers.length === 0) return null;
  const add = async (routineId: Id<"teamRoutines">) => {
    setBusy(routineId);
    setProblem(null);
    try {
      const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      const made = await install({ routineId, zone });
      go({ name: "routine", id: made.routineId });
    } catch (err) {
      setProblem(plainError(err, "Couldn't add that routine. Try again."));
    } finally {
      setBusy(null);
    }
  };
  return (
    <section className="fy-group" aria-label="From your team">
      <div className="fy-group-head">
        <h2>From your team</h2>
      </div>
      <ul className="fy-list">
        {offers.map(({ team, routine }) => (
          <li key={routine.routineId} className="fy-item">
            <div className="fy-row">
              <button
                type="button"
                className="fy-main"
                disabled={busy !== null}
                aria-label={`Add routine: ${routine.name}`}
                onClick={() => void add(routine.routineId)}
              >
                <TIcon name="loop" size={16} className="fy-icon" />
                <span className="fy-text">
                  <span className="fy-title-line">
                    <span className="fy-title">{routine.name}</span>
                  </span>
                  <span className="fy-reason">{routine.description || `Shared by ${team}`}</span>
                </span>
              </button>
            </div>
          </li>
        ))}
      </ul>
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </section>
  );
}

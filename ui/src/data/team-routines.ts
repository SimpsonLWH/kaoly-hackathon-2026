import { useMutation, useQuery } from "../backend/react";
import { ConvexError } from "../backend/values";
import { useMemo } from "react";
import type { Id } from "../backend/data-model";
import { api } from "./backend";

// A team's routine templates (convex/teamRoutines.ts) and who a person's own routine sends its result to (convex/routineRecipients.ts).

export interface TeamRoutineRow {
  routineId: Id<"teamRoutines">;
  name: string;
  description: string;
  version: number;
  installable: boolean;
  autoInstall: boolean;
  updatedAt: number;
}
export interface TeamRoutineFull extends TeamRoutineRow {
  instructions: string;
}

/** The team's routines, newest edit first. Undefined while loading. */
export function useTeamRoutines(teamId: Id<"teams">): TeamRoutineRow[] | undefined {
  return useQuery(api.teamRoutines.list, { teamId }) as TeamRoutineRow[] | undefined;
}

/** One routine's current words. Skipped until a routine is open. */
export function useTeamRoutine(routineId: Id<"teamRoutines"> | null): TeamRoutineFull | undefined {
  return useQuery(api.teamRoutines.get, routineId ? { routineId } : "skip") as TeamRoutineFull | undefined;
}

/** True when an edit lost to someone else's save. */
export function isChanged(err: unknown): boolean {
  return err instanceof ConvexError && typeof err.data === "object" && err.data !== null && err.data.code === "changed";
}

export function useTeamRoutineActions() {
  const create = useMutation(api.teamRoutines.create);
  const edit = useMutation(api.teamRoutines.edit);
  const share = useMutation(api.teamRoutines.setInstallable);
  const auto = useMutation(api.teamRoutines.setAutoInstall);
  const remove = useMutation(api.teamRoutines.remove);
  return useMemo(
    () => ({
      create: (teamId: Id<"teams">, name: string, description: string, instructions: string) =>
        create({ teamId, name, description, instructions }),
      edit: (
        routineId: Id<"teamRoutines">,
        baseVersion: number,
        fields: { name: string; description: string; instructions: string },
      ) => edit({ routineId, baseVersion, ...fields }),
      setInstallable: (routineId: Id<"teamRoutines">, installable: boolean) => share({ routineId, installable }),
      setAutoInstall: (routineId: Id<"teamRoutines">, autoInstall: boolean) => auto({ routineId, autoInstall }),
      remove: (routineId: Id<"teamRoutines">) => remove({ routineId }),
    }),
    [create, edit, share, auto, remove],
  );
}

export interface Recipient {
  _id: Id<"routineRecipients">;
  name: string;
  standing: "off" | "on" | "again";
  standingText: string;
}

/** Whether the person may name recipients at all. Undefined while loading. */
export function useRecipientsAvailable(): boolean | undefined {
  return useQuery(api.routineRecipients.available, {}) as boolean | undefined;
}

export function useRecipients(routineId: Id<"routines">): Recipient[] | undefined {
  return useQuery(api.routineRecipients.list, { routineId }) as Recipient[] | undefined;
}

export function useRecipientActions() {
  const add = useMutation(api.routineRecipients.add);
  const remove = useMutation(api.routineRecipients.remove);
  const standing = useMutation(api.routineRecipients.setStanding);
  return useMemo(
    () => ({
      add: (routineId: Id<"routines">, recipientUserId: Id<"users">, teamId: Id<"teams">) =>
        add({ routineId, recipientUserId, kind: "team", teamId }),
      remove: (recipientId: Id<"routineRecipients">) => remove({ recipientId }),
      setStanding: (recipientId: Id<"routineRecipients">, on: boolean) => standing({ recipientId, on }),
    }),
    [add, remove, standing],
  );
}

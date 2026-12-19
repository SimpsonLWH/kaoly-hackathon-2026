import { useAction, useConvex, useMutation, useQuery } from "../backend/react";
import { useCallback, useMemo } from "react";
import type { Id } from "../backend/data-model";
import { api } from "./backend";

// Shared documents (convex/docSharing.ts): the owner's list, the ones shared with this person, and the calls both sides make.

export interface Grant {
  id: Id<"docGrants">;
  kind: "email" | "team";
  email?: string;
  teamId?: Id<"teams">;
}
export interface SharedDoc {
  id: Id<"sharedDocs">;
  fileName: string;
  createdAt: number;
  linkOn: boolean;
  grants: Grant[];
}
export interface DocSharedWithMe {
  id: Id<"sharedDocs">;
  fileName: string;
  sharedBy: string;
  viaTeam: boolean;
  createdAt: number;
}
export type Answer = { ok: true; text: string } | { ok: false; message: string };

/** The documents this person shares. Undefined while loading. */
export function useMyDocs(): SharedDoc[] | undefined {
  return useQuery(api.docSharing.mine, {}) as SharedDoc[] | undefined;
}

/** The documents shared with this person. Undefined while loading. */
export function useSharedWithMe(): DocSharedWithMe[] | undefined {
  return useQuery(api.docSharing.sharedWithMe, {}) as DocSharedWithMe[] | undefined;
}

export function useDocActions() {
  const share = useAction(api.docSharing.share);
  const addPerson = useMutation(api.docSharing.addPerson);
  const addTeam = useMutation(api.docSharing.addTeam);
  const removeGrant = useMutation(api.docSharing.removeGrant);
  const makeLink = useMutation(api.docSharing.makeLink);
  const revokeLink = useMutation(api.docSharing.revokeLink);
  const unshare = useMutation(api.docSharing.unshare);
  const ask = useAction(api.docSharing.chat);
  return useMemo(
    () => ({
      share: (connectionId: string, link: string) => share({ connectionId: connectionId as Id<"connections">, link }),
      addPerson: (docId: Id<"sharedDocs">, email: string) => addPerson({ docId, email }),
      addTeam: (docId: Id<"sharedDocs">, teamId: Id<"teams">) => addTeam({ docId, teamId }),
      removeGrant: (grantId: Id<"docGrants">) => removeGrant({ grantId }),
      makeLink: (docId: Id<"sharedDocs">) => makeLink({ docId }) as Promise<{ secret: string }>,
      revokeLink: (docId: Id<"sharedDocs">) => revokeLink({ docId }),
      unshare: (docId: Id<"sharedDocs">) => unshare({ docId }),
      askDoc: (docId: Id<"sharedDocs">, question: string) => ask({ docId, question }) as Promise<Answer>,
      askLink: (secret: string, question: string) => ask({ secret, question }) as Promise<Answer>,
    }),
    [share, addPerson, addTeam, removeGrant, makeLink, revokeLink, unshare, ask],
  );
}

/** A person opening a secret link: the document's name, or the one refusal. Read when they ask, so a refusal is an answer, not a crash. */
export function useOpenLink() {
  const client = useConvex();
  return useCallback((secret: string) => client.query(api.docSharing.openLink, { secret }), [client]);
}

export interface GuestLink {
  id: Id<"docShares">;
  fileName: string;
  createdAt: number;
  expiresAt: number;
  revoked: boolean;
  asked: number;
}

/** The links this person has made for anyone to ask about one document (convex/guestDocChat.ts). Undefined while loading. */
export function useGuestLinks(): GuestLink[] | undefined {
  return useQuery(api.guestDocChat.list, {}) as GuestLink[] | undefined;
}

export function useGuestLinkActions() {
  const create = useAction(api.guestDocChat.create);
  const revoke = useMutation(api.guestDocChat.revoke);
  return useMemo(
    () => ({
      create: (connectionId: string, fileId: string) =>
        create({ connectionId: connectionId as Id<"connections">, fileId }) as Promise<{
          secret: string;
          expiresInDays: number;
        }>,
      revoke: (id: Id<"docShares">) => revoke({ id }),
    }),
    [create, revoke],
  );
}

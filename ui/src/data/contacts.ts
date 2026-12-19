import { useMutation, useQuery } from "../backend/react";
import { useMemo } from "react";
import type { Id } from "../backend/data-model";
import { api } from "./backend";

// AI employee-to-AI employee contacts, live (convex/a2a.ts, behind the backend flag a2a.contacts). Every read and write is answered by the
// backend for the signed-in person; a refusal reaches the screens as plain words.

export type Category = "availability" | "work" | "general";
export type Level = "ask" | "auto" | "off";
/** What a contact may hand you as a task: it asks you first, or it can't. Never answered by itself. */
export type TaskLevel = "ask" | "off";
export type ContactState = "pending_out" | "pending_in" | "connected" | "declined";

export interface Contact {
  _id: Id<"a2aContacts">;
  name: string;
  email: string;
  state: ContactState;
  /** Your own settings for this contact; only for a connected one. */
  permissions?: Record<Category, Level> & { tasks?: TaskLevel };
  createdAt: number;
  connectedAt?: number;
}

export interface Waiting {
  _id: Id<"a2aInbox">;
  from: string;
  question: string;
  category: Category;
  declaredCategory: Category;
  /** A question to answer, or a task handed to you. */
  kind: "ask" | "task";
  status: "offered" | "running" | "drafting" | "needs_approval" | "delivered" | "refused" | "blocked" | "expired";
  draft: string;
  steersLeft: number;
  createdAt: number;
  /** Set when the question went to several people together: how many others were asked. */
  huddleOthers?: number;
  /** A task that ended without anything being sent: the list says "Not sent" rather than "Refused". */
  notSent?: boolean;
  /** The words beside the share box, written by the backend. */
  shareNote?: string;
  /** What the others in the group chose to share, while this question is still waiting. */
  sharedWithYou?: { from: string; text: string }[];
}

/** A question put to you, as the list of what you decided shows it. */
export type Received = Waiting & { auto: boolean; sent?: string };

/** A question you asked, and how it ended. */
export interface Asked {
  _id: Id<"a2aRequests">;
  to: string;
  category: Category;
  kind: "ask" | "task";
  question: string;
  status: "waiting" | "answered" | "refused" | "blocked" | "expired";
  answer?: string;
  createdAt: number;
  answeredAt?: number;
}

/** Teammates your AI employee can connect to after you joined a team. */
export interface TeamOffer {
  _id: Id<"a2aOffers">;
  teamName: string;
  names: string[];
}

export const CATEGORY_LABEL: Record<Category, string> = {
  availability: "When you're free",
  work: "Your work",
  general: "General questions",
};
export const CATEGORIES = Object.keys(CATEGORY_LABEL) as Category[];

export const LEVEL_LABEL: Record<Level, string> = { ask: "Ask me", auto: "Answer", off: "Off" };

/** "Henry's AI employee": the first name, with the possessive. */
export function theirPemble(name: string): string {
  const first = name.trim().split(/\s+/)[0];
  if (!first) return "Their AI employee";
  return `${first}${first.endsWith("s") ? "'" : "'s"} AI employee`;
}

/** Your contacts, in every state. Undefined while loading. */
export function useContacts(): Contact[] | undefined {
  return useQuery(api.a2a.contacts, {}) as Contact[] | undefined;
}

/** What waits on you: contact requests, and questions to answer. Undefined while loading. */
export function usePendingContacts(): { requests: Contact[]; questions: Waiting[] } | undefined {
  return useQuery(api.a2a.pending, {}) as { requests: Contact[]; questions: Waiting[] } | undefined;
}

/** How many contact requests, questions and tasks wait on you (the Inbox's Needs action count). 0 while loading. */
export function useContactsWaiting(): number {
  const pending = usePendingContacts();
  return (pending?.requests.length ?? 0) + (pending?.questions.length ?? 0);
}

/** Teams you joined whose members' AI employees you haven't connected to yet. Undefined while loading. */
export function useTeamOffers(): TeamOffer[] | undefined {
  return useQuery(api.a2a.offers, {}) as TeamOffer[] | undefined;
}

export function useReceived(): Received[] | undefined {
  return useQuery(api.a2a.inbox, {}) as Received[] | undefined;
}

export function useAsked(): Asked[] | undefined {
  return useQuery(api.a2a.requests, {}) as Asked[] | undefined;
}

/** Every change a person can make to contacts and to the questions waiting on them. Each one resolves, or throws the backend's own words. */
export function useContactActions() {
  const requestContact = useMutation(api.a2a.requestContact);
  const accept = useMutation(api.a2a.accept);
  const reject = useMutation(api.a2a.reject);
  const withdraw = useMutation(api.a2a.withdraw);
  const remove = useMutation(api.a2a.remove);
  const setPermission = useMutation(api.a2a.setPermission);
  const approve = useMutation(api.a2a.approve);
  const editAndApprove = useMutation(api.a2a.editAndApprove);
  const saveDraft = useMutation(api.a2a.saveDraft);
  const refuse = useMutation(api.a2a.refuse);
  const steer = useMutation(api.a2a.steer);
  const rejectAll = useMutation(api.a2a.rejectAll);
  const acceptTask = useMutation(api.a2a.acceptTask);
  const dismissTask = useMutation(api.a2a.dismissTask);
  const acceptOffer = useMutation(api.a2a.acceptOffer);
  const dismissOffer = useMutation(api.a2a.dismissOffer);
  return useMemo(
    () => ({
      request: (email: string) => requestContact({ email }) as Promise<{ message: string }>,
      accept: (contactId: Id<"a2aContacts">) => accept({ contactId }),
      reject: (contactId: Id<"a2aContacts">) => reject({ contactId }),
      withdraw: (contactId: Id<"a2aContacts">) => withdraw({ contactId }),
      remove: (contactId: Id<"a2aContacts">) => remove({ contactId }),
      setPermission: (contactId: Id<"a2aContacts">, category: Category | "tasks", level: Level) =>
        setPermission({ contactId, category, level }),
      approve: (inboxId: Id<"a2aInbox">, share?: boolean) =>
        approve(share ? { inboxId, shareWithHuddle: true } : { inboxId }),
      editAndApprove: (inboxId: Id<"a2aInbox">, text: string, share?: boolean) =>
        editAndApprove(share ? { inboxId, text, shareWithHuddle: true } : { inboxId, text }),
      saveDraft: (inboxId: Id<"a2aInbox">, text: string) => saveDraft({ inboxId, text }),
      refuse: (inboxId: Id<"a2aInbox">) => refuse({ inboxId }),
      steer: (inboxId: Id<"a2aInbox">, instruction: string) => steer({ inboxId, instruction }),
      rejectAll: () => rejectAll({}) as Promise<number>,
      acceptTask: (inboxId: Id<"a2aInbox">) => acceptTask({ inboxId }) as Promise<"started" | "ended">,
      dismissTask: (inboxId: Id<"a2aInbox">) => dismissTask({ inboxId }),
      acceptOffer: (offerId: Id<"a2aOffers">) => acceptOffer({ offerId }),
      dismissOffer: (offerId: Id<"a2aOffers">) => dismissOffer({ offerId }),
    }),
    [
      requestContact,
      accept,
      reject,
      withdraw,
      remove,
      setPermission,
      approve,
      editAndApprove,
      saveDraft,
      refuse,
      steer,
      rejectAll,
      acceptTask,
      dismissTask,
      acceptOffer,
      dismissOffer,
    ],
  );
}

// Requests from assistants outside Kaoly (convex/a2aHandoff.ts): who may send them, what is waiting, and the public description.

export interface Handoff {
  _id: Id<"a2aHandoffs">;
  from: string;
  address: string;
  text: string;
  createdAt: number;
}

export interface AllowedSender {
  _id: Id<"a2aSenders">;
  address: string;
  label: string;
}

export function useHandoffs(): Handoff[] | undefined {
  return useQuery(api.a2aHandoff.handoffs, {}) as Handoff[] | undefined;
}

export function useOutside() {
  const settings = useQuery(api.a2aHandoff.settings, {}) as
    | { acceptHandoffs: boolean; cardEnabled: boolean }
    | undefined;
  const senders = useQuery(api.a2aHandoff.senders, {}) as AllowedSender[] | undefined;
  const card = useQuery(api.a2aHandoff.cardAddress, {}) as { handle: string } | null | undefined;
  return { settings, senders, card };
}

export function useOutsideActions() {
  const setAcceptHandoffs = useMutation(api.a2aHandoff.setAcceptHandoffs);
  const setCard = useMutation(api.a2aHandoff.setCard);
  const allowSender = useMutation(api.a2aHandoff.allowSender);
  const removeSender = useMutation(api.a2aHandoff.removeSender);
  const acceptHandoff = useMutation(api.a2aHandoff.acceptHandoff);
  const dismissHandoff = useMutation(api.a2aHandoff.dismissHandoff);
  return useMemo(
    () => ({
      setAcceptHandoffs: (on: boolean) => setAcceptHandoffs({ on }),
      setCard: (on: boolean, newAddress?: boolean) => setCard(newAddress ? { on, newAddress } : { on }),
      allowSender: (address: string, label: string) => allowSender({ address, label }),
      removeSender: (senderId: Id<"a2aSenders">) => removeSender({ senderId }),
      acceptHandoff: (handoffId: Id<"a2aHandoffs">) => acceptHandoff({ handoffId }) as Promise<"started" | "ended">,
      dismissHandoff: (handoffId: Id<"a2aHandoffs">) => dismissHandoff({ handoffId }),
    }),
    [setAcceptHandoffs, setCard, allowSender, removeSender, acceptHandoff, dismissHandoff],
  );
}

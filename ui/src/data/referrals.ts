import { useMutation, useQuery } from "../backend/react";
import { plainError } from "../request";
import { api } from "./backend";

// The invite page (convex/referrals.ts): the person's own link, how their invites are going, and who they might invite. Starting an invite hands
// back the words for the chat, which writes the mail in their own voice and shows it behind the usual Go.

/** True once invites are on for this person: Settings lists the Invite page only then. */
export function useInviteOn(): boolean {
  return useQuery(api.referrals.overview, {})?.enabled === true;
}

export function useReferrals() {
  const overview = useQuery(api.referrals.overview, {});
  const suggestions = useQuery(api.referrals.suggest, overview?.enabled ? {} : "skip");
  const rotateLink = useMutation(api.referrals.rotate);
  const ensureLink = useMutation(api.referrals.ensure);
  const startInvite = useMutation(api.referrals.startInvite);
  return {
    overview,
    suggestions,
    ensure: async (): Promise<string | null> => {
      try {
        await ensureLink({});
        return null;
      } catch (err) {
        return plainError(err);
      }
    },
    rotate: async (): Promise<string | null> => {
      try {
        await rotateLink({});
        return null;
      } catch (err) {
        return plainError(err);
      }
    },
    /** The words to give the chat, or the plain reason it can't be started. */
    start: async (email: string): Promise<{ prompt: string } | { problem: string }> => {
      try {
        return { prompt: (await startInvite({ email })).prompt };
      } catch (err) {
        return { problem: plainError(err) };
      }
    },
  };
}

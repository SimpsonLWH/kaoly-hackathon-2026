import { useAction, useMutation, useQuery } from "../backend/react";
import { plainError } from "../request";
import { api } from "./backend";

// Credits and credit packs (convex/billing.ts, convex/credits.ts). Buying opens Stripe's own page; no card number is typed here.

export type CreditsView = {
  plan: string;
  credits: number;
  monthCredits: number;
  usedCredits: number;
  promoCredits: number;
  overageAllowed?: boolean;
  overageBudgetDollars?: number;
};
export type Trial = { plan: string; until: number } | null;
export type Pack = { slug: string; name: string; priceCents: number; credits: number };

export function useBilling() {
  // undefined while loading.
  const credits = useQuery(api.credits.balance, {}) as CreditsView | undefined;
  const packs = useQuery(api.billing.packs, {}) as Pack[] | undefined;
  const trial = useQuery(api.credits.trialStatus, {}) as Trial | undefined;
  const start = useAction(api.billing.startCheckout);
  const setBudget = useMutation(api.credits.setOverageBudget);
  return {
    credits,
    packs,
    trial,
    /** Sets the extra-credits budget in dollars (0 clears it); resolves to a problem to show, or null. */
    setBudget: async (dollars: number): Promise<string | null> => {
      try {
        await setBudget({ dollars });
        return null;
      } catch (err) {
        return plainError(err);
      }
    },
    /** Opens the payment page for a pack; resolves to a problem to show, or null when the browser is leaving. */
    buy: async (pack: string): Promise<string | null> => {
      try {
        const { url } = await start({ pack });
        window.location.assign(url);
        return null;
      } catch (err) {
        return plainError(err);
      }
    },
  };
}

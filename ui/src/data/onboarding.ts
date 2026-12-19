import { useMutation, useQuery } from "../backend/react";
import { makeFunctionReference } from "../backend/server";
import type { SetupState } from "../onboarding/short-flow-model";
import { api } from "./backend";

// Where the owner is in getting set up (convex/onboarding.ts, flag onboarding.state). Undefined while loading.
export function useSetupState(): SetupState | undefined {
  return useQuery(api.onboarding.state, {}) as SetupState | undefined;
}

// users.setName (the name the person confirmed). Held as a plain reference until the generated api carries it.
const setNameRef = makeFunctionReference<"mutation", { name: string }, null>("users:setName");

export function useSetupActions() {
  const setName = useMutation(setNameRef);
  const complete = useMutation(api.onboarding.complete);
  const finish = useMutation(api.onboarding.finish);
  const zone = useMutation(api.users.setTimezone);
  const survey = useMutation(api.onboarding.answerSurvey);
  const claim = useMutation(api.referrals.claimSource);
  return {
    complete: async (step: string) => {
      await complete({ step });
    },
    finish: async () => {
      await finish({});
    },
    setName: async (name: string) => {
      await setName({ name });
    },
    // How the person heard of Pemblo (ON-18): one word from the list, with their own words only for "other".
    answerSurvey: async (answer: string, other?: string) => {
      await survey(other ? { answer, other } : { answer });
    },
    // Where the person came from (26.10): the invite code kept from a link, if any. The first answer is kept by the server.
    claimSource: async (code?: string) => {
      await claim(code ? { code } : {});
    },
    setZone: async (timezone: string) => {
      await zone({ timezone });
    },
  };
}

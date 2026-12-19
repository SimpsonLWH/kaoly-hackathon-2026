import { useMutation, useQuery } from "../backend/react";
import { useCallback, useState } from "react";
import { plainError } from "../request";
import { api } from "./backend";

// How your AI employee sounds (convex/memorySettings.ts): one of five presets, or your own words. Null while loading. A refusal (too long,
// private details, "custom" with nothing written) is shown in the backend's own plain words.

export type Preset = "warm" | "direct" | "concise" | "playful" | "formal";
export type PersonalityChoice = Preset | "custom";

export interface PersonalitySettings {
  personality: PersonalityChoice;
  customText: string | null;
  customMaxChars: number;
}

export function usePersonality() {
  const settings = useQuery(api.memorySettings.getPersonalitySettings, {}) as PersonalitySettings | undefined;
  const setChoice = useMutation(api.memorySettings.setPersonality);
  const setCustom = useMutation(api.memorySettings.setCustomPersonality);
  const [problem, setProblem] = useState<string | null>(null);
  const pick = useCallback(
    /** True when it was saved. */
    async (personality: PersonalityChoice): Promise<boolean> => {
      setProblem(null);
      try {
        await setChoice({ personality });
        return true;
      } catch (err) {
        setProblem(plainError(err));
        return false;
      }
    },
    [setChoice],
  );
  const saveCustom = useCallback(
    async (text: string): Promise<boolean> => {
      setProblem(null);
      try {
        await setCustom({ text });
        return true;
      } catch (err) {
        setProblem(plainError(err));
        return false;
      }
    },
    [setCustom],
  );
  return { settings: settings ?? null, problem, pick, saveCustom };
}

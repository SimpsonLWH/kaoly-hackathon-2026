import { useMutation, useQuery } from "../backend/react";
import { useCallback, useState } from "react";
import { plainError } from "../request";
import { api } from "./backend";

// Settings > General > Language and Show Team tab, on the server (users.me and users.setLanguage; userPreferences.getTeamTabHidden and
// setTeamTabHidden, the Team tab preference kept since 17.25). A pick shows at
// once and goes back if the save fails, with the problem beside it, as the time zone does (time-zone-setting.ts).

type Me = { language?: string } | undefined;

export function useLanguageSetting(): {
  language: string | undefined;
  problem: string | null;
  change: (l: string) => void;
} {
  const me = useQuery(api.users.me, {}) as Me;
  const save = useMutation(api.users.setLanguage);
  const [picked, setPicked] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const change = useCallback(
    (language: string) => {
      setPicked(language);
      setProblem(null);
      save({ language }).catch((error: unknown) => {
        setPicked(null);
        setProblem(plainError(error));
      });
    },
    [save],
  );
  return { language: picked ?? (me ? (me.language ?? "auto") : undefined), problem, change };
}

export function useShowTeamTabSetting(): {
  on: boolean | undefined;
  problem: string | null;
  change: (on: boolean) => void;
} {
  const hidden = useQuery(api.userPreferences.getTeamTabHidden, {}) as boolean | undefined;
  const save = useMutation(api.userPreferences.setTeamTabHidden);
  const [picked, setPicked] = useState<boolean | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const change = useCallback(
    (on: boolean) => {
      setPicked(on);
      setProblem(null);
      save({ hidden: !on }).catch((error: unknown) => {
        setPicked(null);
        setProblem(plainError(error));
      });
    },
    [save],
  );
  return { on: picked ?? (hidden === undefined ? undefined : !hidden), problem, change };
}

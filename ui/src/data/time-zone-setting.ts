import { useMutation, useQuery } from "../backend/react";
import { useCallback, useState } from "react";
import { plainError } from "../request";
import { api } from "./backend";
import { zonePickedInSetup } from "./timezone";

// Settings > General > Time zone, on the server: the zone users.me reads (the person's own, then their calendar's, then
// UTC) and users.setTimezone saves. The pick shows at once (and goes back if the save fails, with the problem beside it).
export function useTimeZoneSetting(): {
  zone: string | undefined;
  problem: string | null;
  change: (zone: string) => void;
} {
  const me = useQuery(api.users.me, {}) as { timezone: string } | undefined;
  const save = useMutation(api.users.setTimezone);
  const [picked, setPicked] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const change = useCallback(
    (zone: string) => {
      setPicked(zone);
      setProblem(null);
      // A zone picked here is the person's choice: the browser's own zone must not replace it on the next load.
      zonePickedInSetup(zone);
      save({ timezone: zone }).catch((error: unknown) => {
        setPicked(null);
        setProblem(plainError(error));
      });
    },
    [save],
  );
  return { zone: picked ?? me?.timezone, problem, change };
}

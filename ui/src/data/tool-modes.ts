import { useQuery } from "../backend/react";
import { useMemo } from "react";
import type { ToolRow } from "../tool-modes-model";
import { api } from "./backend";

// Every action and whether it runs without asking (convex/toolModes.ts `list`), live. Null while loading.
export function useToolModes(): ToolRow[] | null {
  const rows = useQuery(api.toolModes.list, {});
  return useMemo(() => (rows === undefined ? null : rows), [rows]);
}

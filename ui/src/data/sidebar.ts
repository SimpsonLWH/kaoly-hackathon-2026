import { useQuery } from "../backend/react";
import type { SidebarData } from "../sidebar-model";
import { api } from "./backend";

// The sidebar's config and badges (convex/sidebar.ts): one cheap live read, counts already capped.
export function useSidebar(): SidebarData | undefined {
  return useQuery(api.sidebar.get, {}) as SidebarData | undefined;
}

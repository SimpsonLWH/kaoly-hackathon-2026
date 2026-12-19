import { useQuery } from "../backend/react";
import type { CatalogItem } from "../integrations-catalog-model";
import { api } from "./backend";

/** The Integrations tab's cards, live: what exists and what this person has connected (convex/integrations.ts). */
export function useIntegrationsCatalog(): CatalogItem[] | undefined {
  return useQuery(api.integrations.catalog, {}) as CatalogItem[] | undefined;
}

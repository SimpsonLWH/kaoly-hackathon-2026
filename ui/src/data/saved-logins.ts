import { useMutation, useQuery } from "../backend/react";
import { api } from "./backend";

// The owner's saved logins (convex/savedLogins.ts). The list holds the site and its dates, never a username or a password; a
// password goes up once, in `save`, and nothing here keeps it.

export interface SavedLogin {
  origin: string;
  createdAt: number;
  lastUsedAt: number | null;
  lastFailedAt: number | null;
}

export function useSavedLogins() {
  const logins = useQuery(api.savedLogins.list, {}) as SavedLogin[] | undefined;
  const save = useMutation(api.savedLogins.save);
  const remove = useMutation(api.savedLogins.remove);
  return {
    logins,
    save: (input: { origin: string; username: string; secret: string }) => save(input),
    remove: (origin: string) => remove({ origin }),
  };
}

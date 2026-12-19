import { useAction, useMutation } from "../backend/react";
import { plainError } from "../request";
import { api } from "./backend";

// "Delete my account" (convex/accountDeletion.ts `request`). The owner types their own email; the server checks it again, and that the sign-in is under 10 minutes old (convex/recentSignIn.ts). From the
// moment it goes through the account is shut, so the caller signs out at once.

export function useDeleteAccount() {
  const request = useMutation(api.accountDeletion.request);
  const prove = useAction(api.recentSignIn.prove);
  return async (email: string): Promise<string | null> => {
    try {
      await prove({});
      await request({ email });
      return null;
    } catch (err) {
      return plainError(err);
    }
  };
}

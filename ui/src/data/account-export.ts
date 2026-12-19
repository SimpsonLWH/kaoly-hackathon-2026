import { useAction, useMutation, useQuery } from "../backend/react";
import { useEffect, useRef, useState } from "react";
import { useAccessToken } from "../auth-actions";
import { siteUrl } from "../picture";
import { plainError } from "../request";
import { api, CONVEX_URL } from "./backend";

// "Download my data" (convex/accountExport.ts): ask for it, watch it get ready, then fetch its files. Each file has a link that works
// for 7 days; the page puts them in one zip. A file has no address of its own: it is fetched from GET /export/file with the owner's
// sign-in token (docs/specs/account-data.md, section 2), so a copied address opens nothing.

export type ExportFile = { path: string; bytes: number };
export type ExportView = {
  id: string;
  state: "building" | "ready" | "failed";
  requestedAt: number;
  expiresAt: number;
  files: ExportFile[];
  truncated: boolean;
  /** A ready export is waiting but this sign-in is not recent, so its files are not listed yet. */
  signInAgain?: boolean;
} | null;

/** One file of the owner's ready export, fetched with their sign-in; throws when it is refused or the connection fails. */
export async function fetchExportFile(
  id: string,
  path: string,
  token: string | null,
  cloud: string | undefined,
): Promise<ArrayBuffer> {
  if (token === null || !cloud) throw new Error("download");
  const query = `id=${encodeURIComponent(id)}&path=${encodeURIComponent(path)}`;
  const res = await fetch(`${siteUrl(cloud)}/export/file?${query}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error("download");
  return res.arrayBuffer();
}

export function useAccountExport() {
  const token = useAccessToken();
  // Read at fetch time, not captured at render: the sign-in renews every few minutes and a long zip outlives one token.
  const latest = useRef(token);
  latest.current = token;
  // undefined while loading, null when there has never been one.
  const status = useQuery(api.accountExport.status, {}) as ExportView | undefined;
  const request = useMutation(api.accountExport.request);
  const prove = useAction(api.recentSignIn.prove);
  const [problem, setProblem] = useState<string | null>(null);
  // A ready export lists its files only to a recent sign-in: renew the proof once, and the list fills in by itself.
  const needsProof = status?.signInAgain === true;
  const proving = useRef(false);
  useEffect(() => {
    if (!needsProof || proving.current) return;
    proving.current = true;
    prove({})
      .catch((err) => setProblem(plainError(err)))
      .finally(() => {
        proving.current = false;
      });
  }, [needsProof, prove]);
  return {
    status,
    problem,
    setProblem,
    /** Fetches one file of export `id` with the owner's sign-in. */
    fetchFile: (id: string, path: string) => fetchExportFile(id, path, latest.current, CONVEX_URL),
    ask: async (): Promise<boolean> => {
      setProblem(null);
      try {
        await prove({});
        await request({});
        return true;
      } catch (err) {
        setProblem(plainError(err));
        return false;
      }
    },
  };
}

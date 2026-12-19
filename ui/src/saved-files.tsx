import { useQuery } from "./backend/react";
import { useState } from "react";
import { useAccessToken } from "./auth-actions";
import { api, CONVEX_URL } from "./data/backend";
import { downloadBlob } from "./download";
import { siteUrl } from "./picture";

// "Files from the web": what the agent saved while browsing (convex/browserDownloads.ts, parity row r192). Each is saved, never opened by
// the agent unless asked; here the owner takes it with their sign-in (GET /browser/download), so a copied address opens nothing.

export type SavedFile = {
  id: string;
  name: string;
  contentType: string;
  size: number;
  savedAt: number;
  expiresAt: number;
};

export function sizeWords(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** One saved file, fetched with the owner's sign-in; throws when refused or the connection fails. */
export async function fetchSavedFile(id: string, token: string | null, cloud: string | undefined): Promise<Blob> {
  if (token === null || !cloud) throw new Error("download");
  const res = await fetch(`${siteUrl(cloud)}/browser/download?id=${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error("download");
  return res.blob();
}

export function SavedFilesView(props: { files: SavedFile[]; onTake: (f: SavedFile) => Promise<void> }) {
  const [problem, setProblem] = useState<string | null>(null);
  if (props.files.length === 0) return null;
  return (
    <>
      <h3 className="tp-subhead">Files from the web</h3>
      <ul className="library">
        {props.files.map((f) => (
          <li key={f.id} className="library-row">
            <span>{f.name}</span> <span className="tp-muted">{sizeWords(f.size)}</span>{" "}
            <button
              type="button"
              className="link-button"
              onClick={() => {
                setProblem(null);
                props.onTake(f).catch(() => setProblem("Couldn't download that. Try again."));
              }}
            >
              Download
            </button>
          </li>
        ))}
      </ul>
      {problem && (
        <p className="tp-muted" role="alert">
          {problem}
        </p>
      )}
    </>
  );
}

export function SavedFiles() {
  const token = useAccessToken();
  const files = useQuery(api.browserDownloads.mine, {}) as SavedFile[] | undefined;
  return (
    <SavedFilesView
      files={files ?? []}
      onTake={async (f) => downloadBlob(await fetchSavedFile(f.id, token, CONVEX_URL), f.name)}
    />
  );
}

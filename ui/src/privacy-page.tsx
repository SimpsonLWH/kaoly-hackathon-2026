import { zipSync } from "fflate";
import { useState } from "react";
import { type ExportFile, useAccountExport } from "./data/account-export";
import { downloadBlob } from "./download";
import { Group, Row } from "./settings-parts";
import { Button } from "./ui";

// Privacy: one thing, a copy of your data (docs/specs/account-data.md sections 1 and 2; parity rows 10.7, 16.27). Ask for it, it is
// made in the background, then one zip comes down. Nothing here is shared or sent anywhere.

/** One zip from the export's files, each fetched by its path; the folders are the ones in the export. */
export async function zipFiles(files: ExportFile[], get: (path: string) => Promise<ArrayBuffer>): Promise<Blob> {
  const entries: Record<string, Uint8Array> = {};
  for (const f of files) entries[f.path] = new Uint8Array(await get(f.path));
  return new Blob([zipSync(entries) as BlobPart], { type: "application/zip" });
}

/** The server allows one request a day (convex/accountExport.ts EVERY_MS). */
const DAY_MS = 24 * 60 * 60 * 1000;
const until = (t: number) => new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "long" });

export function PrivacyPage(props: { get?: (path: string) => Promise<ArrayBuffer> }) {
  const { status, problem, setProblem, ask, fetchFile } = useAccountExport();
  const [busy, setBusy] = useState(false);

  async function download() {
    if (!status || busy) return;
    setBusy(true);
    setProblem(null);
    try {
      const id = status.id;
      downloadBlob(await zipFiles(status.files, props.get ?? ((path) => fetchFile(id, path))), "my-data.zip");
    } catch {
      setProblem("That didn't download. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const ready = status?.state === "ready" && Date.now() < status.expiresAt;
  const making = status?.state === "building";
  const tooBig = ready && status.truncated;
  const canRefresh = ready && !tooBig && Date.now() - status.requestedAt >= DAY_MS;
  return (
    <Group
      title="Your data"
      foot="Your chats, memory, routines and settings, as plain files you can open without Pemblo. Passwords and saved logins are never in it."
    >
      {ready && !tooBig ? (
        <Row label="Your data is ready" detail={`Ready to download until ${until(status.expiresAt)}.`}>
          <Button kind="text" onClick={() => void download()} disabled={busy}>
            {busy ? "Downloading…" : "Download"}
          </Button>
          {canRefresh && (
            <Button kind="text" onClick={() => void ask()} disabled={busy}>
              Get a fresh copy
            </Button>
          )}
        </Row>
      ) : (
        <Row
          label="Download your data"
          detail={making ? "Getting your data ready. You can leave this page." : "It takes a few minutes to get ready."}
        >
          <Button kind="text" onClick={() => void ask()} disabled={making || status === undefined || tooBig}>
            {making ? "Getting ready…" : "Get my data"}
          </Button>
        </Row>
      )}
      {tooBig && <p className="empty">Your data is too big to download in one go here yet.</p>}
      {status?.state === "failed" && !problem && (
        <p className="problem" role="alert">
          Getting your data didn't work. Try again.
        </p>
      )}
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </Group>
  );
}

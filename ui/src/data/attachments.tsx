import { useCallback, useEffect } from "react";
import { setUploader } from "../api";
import { isPaste } from "../attach-check";
import { useAccessToken } from "../auth-actions";
import { toast } from "../dialogs";
import { siteUrl } from "../picture";
import type { Attachment } from "../types";
import { track } from "./analytics";
import { api, CONVEX_URL, convexClient } from "./backend";

// Files in chat (docs/specs/step-1-assistant.md, "Attachments in chat"). The bytes go to POST /attachments with the
// owner's sign-in; the server checks them by their first bytes and answers with the stored file or one plain line.

/** What the server answers for a stored file. */
interface Stored {
  _id: string;
  kind: "image" | "pdf" | "text";
  mime: string;
  name: string;
  bytes: number;
}

/** The screens' shape of a stored file. */
export function attachmentOf(s: Pick<Stored, "_id" | "name" | "mime" | "bytes">): Attachment {
  return { id: s._id, name: s.name, type: s.mime, size: s.bytes };
}

/** Uploads one file; throws the server's plain words when it is refused. */
export async function uploadFile(file: File, token: string | null, cloud: string | undefined): Promise<Attachment> {
  if (token === null) throw new Error("Sign in to attach files.");
  if (!cloud) throw new Error("Files can't be attached in this build.");
  let res: Response;
  try {
    // A long paste says so, and only then is text taken as a file (convex/attachments.ts).
    const query = isPaste(file) ? "paste=1" : `name=${encodeURIComponent(file.name)}`;
    res = await fetch(`${siteUrl(cloud)}/attachments?${query}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: file,
    });
  } catch {
    throw new Error("That file didn't upload. Check your connection and try again.");
  }
  if (!res.ok) {
    const said = (await res.text().catch(() => "")).trim();
    throw new Error(said && said.length < 200 ? said : "That file can't be attached.");
  }
  const stored = (await res.json()) as Stored;
  // One analytics event per file that was stored (26.5): the kind only, never the name.
  track("file_attached", { kind: stored.kind });
  return attachmentOf(stored);
}

/** Installs the real upload while the app is signed in. It draws nothing. */
export function AttachmentUploads() {
  const token = useAccessToken();
  useEffect(() => {
    setUploader({
      upload: (file) => uploadFile(file, token, CONVEX_URL),
      discard: async (id) => {
        await convexClient().mutation(api.attachments.discard, { attachmentId: id as never });
      },
    });
    return () => setUploader(null);
  }, [token]);
  return null;
}

// Only these are drawn by the browser; anything else is saved as a download, so a file can never run as a page of this site.
const SHOWN = /^(image\/(png|jpeg|gif|webp)|application\/pdf|text\/plain)\b/;

/** Fetches one of the person's own files and opens it in a new tab. The tab opens first (a click allows it) and is pointed at the
 * file when it arrives. Says so in plain words when the file can't be opened. */
export async function openAttachment(id: string, token: string | null, cloud: string | undefined): Promise<void> {
  const tab = window.open("", "_blank");
  const fail = () => {
    tab?.close();
    toast("That file can't be opened right now.");
  };
  if (token === null || !cloud) return fail();
  try {
    const res = await fetch(`${siteUrl(cloud)}/attachments?id=${encodeURIComponent(id)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return fail();
    const type = res.headers.get("Content-Type") ?? "";
    const bytes = await res.blob();
    const url = URL.createObjectURL(new Blob([bytes], { type: SHOWN.test(type) ? type : "application/octet-stream" }));
    if (tab) {
      tab.opener = null; // the file's page must not reach back into the app
      tab.location.href = url;
    } else window.location.assign(url);
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch {
    fail();
  }
}

/** The opener for the signed-in person's files, ready for a click handler. */
export function useOpenAttachment(): (id: string) => void {
  const token = useAccessToken();
  return useCallback((id: string) => void openAttachment(id, token, CONVEX_URL), [token]);
}

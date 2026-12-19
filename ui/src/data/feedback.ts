import { useMutation } from "../backend/react";
import { useCallback } from "react";
import { useAccessToken } from "../auth-actions";
import { siteUrl } from "../picture";
import { plainError } from "../request";
import { api, CONVEX_URL } from "./backend";

// Sending feedback (convex/feedback.ts): the screenshot, if there is one, is uploaded first and then named in the send.
// An upload that worked is handed back, so sending again after a refusal doesn't upload the same file twice.

export interface Sent {
  /** Null when it was sent; otherwise the plain words for what went wrong. */
  problem: string | null;
  /** The stored screenshot, when its upload worked. */
  uploaded?: string;
}

export function useSendFeedback() {
  const send = useMutation(api.feedback.send);
  const token = useAccessToken();
  return useCallback(
    async (text: string, file: File | null, page: string, uploaded?: string): Promise<Sent> => {
      let screenshotId = uploaded;
      try {
        if (file && !screenshotId) {
          screenshotId = await postScreenshot(file, token, CONVEX_URL);
        }
        await send({ text, page, ...(screenshotId ? { screenshotId: screenshotId as never } : {}) });
        return { problem: null };
      } catch (err) {
        return { problem: plainError(err), ...(screenshotId ? { uploaded: screenshotId } : {}) };
      }
    },
    [send, token],
  );
}

/** Posts the picture to the server, which stores it and records it as this person's. Throws the server's plain words when refused. */
export async function postScreenshot(file: File, token: string | null, cloud: string | undefined): Promise<string> {
  if (token === null) throw new Error("Sign in to send a screenshot.");
  if (!cloud) throw new Error("Screenshots can't be sent in this build.");
  let res: Response;
  try {
    res = await fetch(`${siteUrl(cloud)}/feedback/screenshot`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: file,
    });
  } catch {
    throw new Error("The screenshot didn't upload. Try again.");
  }
  if (!res.ok) {
    const said = (await res.text().catch(() => "")).trim();
    throw new Error(said && said.length < 200 ? said : "The screenshot didn't upload. Try again.");
  }
  const got = ((await res.json().catch(() => ({}))) as { storageId?: string }).storageId;
  if (!got) throw new Error("The screenshot didn't upload. Try again.");
  return got;
}

/** Lets go of a screenshot that was uploaded but will not be sent. Best effort: a failure here changes nothing for the person. */
export function useDiscardUpload() {
  const discard = useMutation(api.feedback.discardUpload);
  return useCallback((id: string) => void discard({ screenshotId: id as never }).catch(() => undefined), [discard]);
}

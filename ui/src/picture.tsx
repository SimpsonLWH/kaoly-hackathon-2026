import { useEffect, useState } from "react";
import { useAccessToken } from "./auth-actions";
import { CONVEX_URL } from "./data/backend";
import { hostOf } from "./message-render";

// "Show images" (prompt-injection spec, layer E). A picture from outside the page is never loaded by the page itself.
// It is fetched only on the owner's tap, through our server (convex/imageProxy.ts), which checks the address against the
// reply it came from. The request carries the owner's own sign-in, and the bytes are shown as a blob, so no address for the
// picture is ever made.

// The deployment's HTTP address, where the picture route lives. A local backend serves it one port above its API.
export function siteUrl(cloud: string): string {
  if (cloud.endsWith(".convex.cloud")) return cloud.replace(/\.convex\.cloud$/, ".convex.site");
  const url = new URL(cloud);
  url.port = String(Number(url.port) + 1);
  return url.origin;
}

type PictureState =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "shown"; url: string }
  | { kind: "refused"; text: string };

export function PictureButton({ messageId, src, alt }: { messageId: string; src: string; alt: string }) {
  const token = useAccessToken();
  const [state, setState] = useState<PictureState>({ kind: "idle" });
  const host = hostOf(src);
  // A picture's blob is released once the page stops showing it.
  useEffect(() => {
    if (state.kind !== "shown") return;
    const { url } = state;
    return () => URL.revokeObjectURL(url);
  }, [state]);

  const show = async () => {
    if (token === null) {
      setState({ kind: "refused", text: "Sign in to see pictures." });
      return;
    }
    // Without a deployment address this build can't reach the route at all: say so, instead of a failed request.
    if (!CONVEX_URL) {
      setState({ kind: "refused", text: "Pictures can't be loaded in this build." });
      return;
    }
    setState({ kind: "loading" });
    try {
      const query = `message=${encodeURIComponent(messageId)}&url=${encodeURIComponent(src)}`;
      const response = await fetch(`${siteUrl(CONVEX_URL)}/image?${query}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        setState({ kind: "refused", text: await response.text() });
        return;
      }
      setState({ kind: "shown", url: URL.createObjectURL(await response.blob()) });
    } catch {
      setState({ kind: "refused", text: "That picture couldn't be loaded." });
    }
  };

  if (state.kind === "shown") return <img src={state.url} alt={alt} style={{ maxWidth: "100%", height: "auto" }} />;
  return (
    <span className="picture-hold">
      <button type="button" onClick={show} disabled={state.kind === "loading"}>
        {state.kind === "loading" ? "Loading…" : "Show images"}
      </button>
      {host !== null && <bdi dir="ltr"> from {host}</bdi>}
      {state.kind === "refused" && <span role="note"> {state.text}</span>}
    </span>
  );
}

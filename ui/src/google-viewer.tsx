import { useEffect, useState } from "react";
import type { LibraryRow } from "./content-types";
import { TIcon } from "./glyphs";

// A Google Doc, Sheet or Slides file shown in a panel beside the Library list (flag drive.embed). The frame is Google's own /edit page, so it
// shows what the person is signed in to in this browser. The page cannot see inside the frame, so a frame that has not loaded after
// FRAME_WAIT_MS gets a plain line. "Open in Google" stays visible the whole time.

export const FRAME_WAIT_MS = 8000;
export const STUCK_LINE = "Google needs you signed in here. Open it in Google instead.";

export function GoogleViewer({ row, url, onClose }: { row: LibraryRow; url: string; onClose: () => void }) {
  const [state, setState] = useState<"loading" | "ready" | "stuck">("loading");

  // A different file starts over: the wait begins again and the old frame's load is forgotten.
  useEffect(() => {
    setState("loading");
    const timer = setTimeout(() => setState((s) => (s === "loading" ? "stuck" : s)), FRAME_WAIT_MS);
    return () => clearTimeout(timer);
  }, [row.id]);

  return (
    <aside
      className="lib-viewer"
      aria-label={`${row.title}, open in the Library`}
      onKeyDown={(e) => e.key === "Escape" && onClose()}
    >
      <div className="lib-viewer-head">
        <span className="lib-viewer-title">{row.title}</span>
        <a className="lib-google" href={url} target="_blank" rel="noopener noreferrer">
          Open in Google
        </a>
        <button type="button" className="lib-icon-btn" aria-label="Close" onClick={onClose}>
          <TIcon name="close" size={16} />
        </button>
      </div>
      {state === "stuck" && (
        <p className="lib-viewer-note" role="status">
          {STUCK_LINE}
        </p>
      )}
      <iframe
        key={row.id}
        className="lib-viewer-frame"
        title={row.title}
        src={url}
        sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads"
        referrerPolicy="strict-origin-when-cross-origin"
        onLoad={() => setState((s) => (s === "stuck" ? s : "ready"))}
        onError={() => setState("stuck")}
      />
    </aside>
  );
}

import { createContext, type ReactNode, useContext, useState } from "react";
import { runAction } from "./backend/live-threads";
import { refreshLive } from "./backend/store";
import { go, resolve } from "./router";
import type { Components } from "react-markdown";

// What a reply may show of an address (layer E of the prompt-injection spec). A reply is text: a link is an
// address a person can click, and nothing in a reply loads on its own. Only http and https addresses are links.
// Anything else (javascript:, data:, a relative address) is plain words.

// The parsed http or https address, or null for anything else. The link goes to this parse's own `href`, so the host the
// owner reads is the host the link opens: a shorthand like "https:bank.example" is an address on bank.example, not a
// path on the page the owner is on.
function webUrl(address: string | undefined): URL | null {
  if (!address) return null;
  let url: URL;
  try {
    // An app path ("/team/employee/…", "/home#act=…") is an address on this site.
    url = address.startsWith("/") && typeof location !== "undefined" ? new URL(address, location.origin) : new URL(address);
  } catch {
    return null;
  }
  return url.protocol === "https:" || url.protocol === "http:" ? url : null;
}

/** The host of an http or https address, or null for anything else. Parsed from the address, never from the words. */
export function hostOf(address: string | undefined): string | null {
  return webUrl(address)?.host ?? null;
}

// Inside a link an image is only its words: a link can't hold another link, and the image is still never requested.
const InLink = createContext(false);

/** A link. It opens in a new tab. The destination's host is always shown after the words, taken from the address and
 * never from the words. Both are isolated (bdi), so bidi controls in the words can't reorder the host. An anchor
 * fetches nothing until it is clicked, so no preview is made. */
export function SafeLink({ href, children }: { href?: string; children?: ReactNode }) {
  const url = webUrl(href);
  const host = url?.host ?? null;
  if (host === null) return <>{children}</>;
  // The app's own addresses: an action link runs its action, an API file opens in a new tab, a page opens here.
  if (url && typeof location !== "undefined" && url.origin === location.origin) {
    if (url.hash.startsWith("#act=")) {
      const action = decodeURIComponent(url.hash.slice(5));
      return (
        <ActionLink key={action} action={action}>
          {children}
        </ActionLink>
      );
    }
    if (url.pathname.startsWith("/api/"))
      return (
        <a href={url.href} target="_blank" rel="noopener noreferrer">
          {children}
        </a>
      );
    return (
      <a
        href={url.href}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey) return;
          e.preventDefault();
          go(resolve(url.pathname));
        }}
      >
        {children}
      </a>
    );
  }
  // The whole unit (link, host and warning) is one isolate with a fixed direction, so an override before or after it
  // can't reorder its pieces: the host can't end up where the words are.
  return (
    <bdi dir="ltr">
      <a href={url?.href} target="_blank" rel="noopener noreferrer">
        <bdi>
          <InLink.Provider value={true}>{children}</InLink.Provider>
        </bdi>
      </a>
      <span className="link-host">
        {" "}
        (<bdi dir="ltr">{host}</bdi>)
      </span>
    </bdi>
  );
}

/** The main step on a quote (approve it, then record the customer's yes) shows as a button. Other actions stay links. */
const BUTTON_ACTIONS = ["case-approve:", "case-accept:"];

/** A link that calls the API once (approve, reject, accept, hire). Its words then say what happened. */
function ActionLink({ action, children }: { action: string; children?: ReactNode }) {
  const [said, setSaid] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // A suggested question: a chip that asks it, and stays.
  if (action.startsWith("ask:")) {
    return (
      <button type="button" className="chip-toggle" onClick={() => void runAction(action)}>
        {children}
      </button>
    );
  }
  // Folding the step list: a quiet toggle that stays.
  if (action.startsWith("toggle-timeline:")) {
    return (
      <button type="button" className="text-action timeline-toggle" onClick={() => void runAction(action)}>
        {children}
      </button>
    );
  }
  if (said !== null) return <>{said}</>;
  const run = async () => {
    if (busy) return;
    setBusy(true);
    try {
      setSaid(await runAction(action));
    } catch (err) {
      setSaid(`Did not go through: ${(err as Error).message}`);
    } finally {
      setBusy(false);
      refreshLive();
    }
  };
  if (BUTTON_ACTIONS.some((p) => action.startsWith(p))) {
    return (
      <button type="button" className="button button-primary action-button" disabled={busy} aria-busy={busy} onClick={() => void run()}>
        {busy ? "Working…" : children}
      </button>
    );
  }
  return (
    <a
      href={`#${action}`}
      aria-busy={busy}
      onClick={(e) => {
        e.preventDefault();
        void run();
      }}
    >
      {busy ? "Working…" : children}
    </a>
  );
}

/** An image the model wrote is never requested. It shows as a link to its address, named by its host, and opens only
 * if the owner clicks it. Inside a link it is only its words. (The image proxy for exact-match images is PR 10b.) */
export function ImageLink({ src, alt }: { src?: string; alt?: string }) {
  const url = webUrl(src);
  const host = url?.host ?? null;
  const inLink = useContext(InLink);
  if (host === null) return <>{alt || "Image"}</>;
  if (inLink) return <>Image from {host}</>;
  return (
    <bdi dir="ltr">
      <a href={url?.href} target="_blank" rel="noopener noreferrer">
        Image from <bdi dir="ltr">{host}</bdi>
      </a>
    </bdi>
  );
}

/** The parts of Markdown that carry an address. Every drawing of model text uses these. */
export const MESSAGE_PARTS: Components = {
  a: ({ href, children }) => <SafeLink href={href}>{children}</SafeLink>,
  img: ImageLink,
};

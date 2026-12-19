import { isValidElement, type ReactNode, useEffect, useState } from "react";
import ReactMarkdown, { type Components, defaultUrlTransform } from "react-markdown";
import remarkGfm from "remark-gfm";
import { withoutBidi } from "./shared/bidiText";
import { hostOf, ImageLink, MESSAGE_PARTS, SafeLink } from "./message-render";
import { PictureButton } from "./picture";
import { tabTables } from "./tab-table";
import type { WikiSource } from "./types";
import { citationOf, sourceCard, wikiMarkup, wikiSlugOf } from "./wiki-markup";

// Split's answers and people's messages are Markdown. They're drawn as the page's own elements:
// react-markdown builds React nodes, never HTML strings, and it leaves raw HTML out (the model's
// `<script>` is text, not markup), so nothing from a message runs.

/** The parts Markdown draws that need more than their plain tag: links, images, code, tables. */
const PARTS: Components = {
  // Links and images follow the reply rules (message-render): http or https only, the host shown, no image loaded.
  ...MESSAGE_PARTS,
  // A company brain answer's "[n](cite:n "Page title")": a small superscript number naming its page on hover. A link
  // with a title keeps it as its hover text.
  a: ({ href, title, children }) => {
    const n = citationOf(href);
    if (n !== null)
      return (
        <sup className="wiki-cite" title={title}>
          <span className="wiki-cite-mark">{n}</span>
        </sup>
      );
    return title ? (
      <span title={title}>
        <SafeLink href={href}>{children}</SafeLink>
      </span>
    ) : (
      <SafeLink href={href}>{children}</SafeLink>
    );
  },
  pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
  // A wide table scrolls sideways inside its own box instead of pushing the page.
  table: ({ children }) => (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: a scroll region must be focusable so the keyboard can scroll a wide table
    <div className="table-scroll" tabIndex={0} role="region" aria-label="Table">
      <table>{children}</table>
    </div>
  ),
};

/** What the wiki adds to a section's Markdown: the page titles, the section's sources, and how to open a page. */
export interface WikiLinks {
  titles: ReadonlyMap<string, string>;
  sources: WikiSource[];
  onOpen: (slug: string) => void;
  /** The page being read: its own name is not turned into a link to itself. */
  current?: string;
}

/** The reply a picture belongs to, for "Show images" (convex/imageProxy.ts). Without it, pictures stay links. */
export interface PictureSource {
  messageId: string;
}

// The same parts, with each picture offered as "Show images" for this reply. An address that isn't http or https
// stays the reply's plain image link, as it is everywhere else.
const pictureParts = ({ messageId }: PictureSource): Components => ({
  ...PARTS,
  img: ({ src, alt }) =>
    hostOf(src) === null ? (
      <ImageLink src={src} alt={alt} />
    ) : (
      <PictureButton messageId={messageId} src={src ?? ""} alt={alt ?? ""} />
    ),
});

type MdNode = { type?: string; children?: MdNode[]; [field: string]: unknown };

/** Takes direction overrides and control characters out of the text AFTER the parser has decoded entities, so "&#x202e;" (or
 * one made by removing a NUL from "&#x20<NUL>2e;") cannot draw an override. */
function remarkNoBidi() {
  const walk = (node: MdNode) => {
    // Every string the parser made, not only a text node's value: an image's alt, a link's or image's title and url, a code block's
    // language, a footnote or reference label. All of them can be drawn or put in an attribute.
    for (const [field, value] of Object.entries(node)) {
      if (field !== "type" && typeof value === "string") node[field] = withoutBidi(value);
    }
    for (const child of node.children ?? []) walk(child);
  };
  return walk;
}
const PLUGINS = [remarkGfm, remarkNoBidi];

/** Markdown from the server, as the page's own elements. Keep it the one way text is drawn. */
export function Prose({ text, wiki, pictures }: { text: string; wiki?: WikiLinks; pictures?: PictureSource }) {
  if (!wiki) {
    return (
      <ReactMarkdown remarkPlugins={PLUGINS} components={pictures ? pictureParts(pictures) : PARTS} urlTransform={wikiUrl}>
        {tabTables(text)}
      </ReactMarkdown>
    );
  }
  return (
    <ReactMarkdown remarkPlugins={PLUGINS} components={wikiParts(wiki)} urlTransform={wikiUrl}>
      {wikiMarkup(tabTables(text), wiki.titles, wiki.sources.length)}
    </ReactMarkdown>
  );
}

// The wiki's own two addresses survive react-markdown's URL check; every other address is checked as usual.
const wikiUrl = (url: string): string =>
  url.startsWith("wiki:") || url.startsWith("cite:") ? url : defaultUrlTransform(url);

// A wiki section: [[slug]] links open the page in this tab, and [n] is a citation with a hover card.
function wikiParts(wiki: WikiLinks): Components {
  return {
    ...PARTS,
    a: ({ href, children }) => {
      const slug = wikiSlugOf(href);
      if (slug !== null) {
        return (
          <button type="button" className="wiki-link" onClick={() => wiki.onOpen(slug)}>
            {children}
          </button>
        );
      }
      const n = citationOf(href);
      if (n !== null) return <Citation n={n} source={wiki.sources[n - 1]} />;
      return <SafeLink href={href}>{children}</SafeLink>;
    },
  };
}

/** A superscript citation. Hovering or focusing it shows the source: what it was, its subject, and
 * who sent it and when. Never the body. */
function Citation({ n, source }: { n: number; source: WikiSource | undefined }) {
  const card = source ? sourceCard(source) : null;
  return (
    <sup className="wiki-cite">
      <a href={`#cite-${n}`} className="wiki-cite-mark" onClick={(e) => e.preventDefault()} aria-label={`Source ${n}`}>
        {n}
      </a>
      {card && (
        <span className="wiki-cite-card" role="tooltip">
          <span className="wiki-cite-kind">{card.kind}</span>
          <span className="wiki-cite-subject">{card.subject}</span>
          {card.meta && <span className="wiki-cite-meta">{card.meta}</span>}
        </span>
      )}
    </sup>
  );
}

/** A fenced block: its language, a Copy button, and the code in a box that scrolls sideways. */
function CodeBlock({ children }: { children?: ReactNode }) {
  const code = isValidElement<{ className?: string; children?: ReactNode }>(children) ? children : null;
  const language = /language-([\w+#.-]+)/.exec(code?.props.className ?? "")?.[1];
  const source = plainText(code ? code.props.children : children).replace(/\n$/, "");
  return (
    <div className="code-block">
      <div className="code-head">
        <span className="code-language">{language ?? ""}</span>
        <CopyButton text={source} label="Copy code" />
      </div>
      <pre>{children}</pre>
    </div>
  );
}

/** The text under a node, for copying what's shown. */
function plainText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(plainText).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return plainText(node.props.children);
  return "";
}

/** Copies `text` and says so for a moment. If the browser refuses, nothing changes. */
export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(timer);
  }, [copied]);
  return (
    <button
      type="button"
      className="copy-button"
      aria-label={label}
      title={label}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
        } catch {
          /* the browser said no: the text stays on the page to select */
        }
      }}
    >
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

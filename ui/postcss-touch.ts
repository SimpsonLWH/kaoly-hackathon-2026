// Touch rules for every stylesheet, applied while it is built, so no one has to remember them.
//  1. A :hover rule only applies where the pointer can hover (a mouse or trackpad). On a phone the first tap would
//     otherwise leave the hover look stuck on the thing tapped.
//  2. The same look, for the properties that only colour a control, is also given to :active, so a press shows at once
//     on a phone, where hover is gone.
// Nothing here changes how the desktop looks.

const GATE = "(hover: hover) and (pointer: fine)";
// Only these may be copied to :active: they colour or dim a control, they never move or resize it.
const PRESS_SAFE = new Set([
  "background",
  "background-color",
  "color",
  "opacity",
  "border-color",
  "box-shadow",
  "filter",
]);

// A :hover inside :not( or :where( is not a hover look (":not(:hover)" is true on a phone), so it is left alone.
// Splits a selector into the plain parts and those nested groups.
const parts = (selector: string): { text: string; nested: boolean }[] => {
  const out: { text: string; nested: boolean }[] = [];
  let plain = "";
  for (let i = 0; i < selector.length; ) {
    const m = /^:(not|where)\(/.exec(selector.slice(i));
    if (!m) {
      plain += selector[i++];
      continue;
    }
    if (plain) out.push({ text: plain, nested: false });
    plain = "";
    let depth = 1;
    const start = i;
    i += m[0].length;
    while (i < selector.length && depth > 0) {
      if (selector[i] === "(") depth++;
      else if (selector[i] === ")") depth--;
      i++;
    }
    out.push({ text: selector.slice(start, i), nested: true });
  }
  if (plain) out.push({ text: plain, nested: false });
  return out;
};
const HOVER = /:hover(?![\w-])/;
const hasHover = (selector: string) => parts(selector).some((p) => !p.nested && HOVER.test(p.text));
const toActive = (selector: string) =>
  parts(selector)
    .map((p) => (p.nested ? p.text : p.text.replace(/:hover(?![\w-])/g, ":active")))
    .join("");
const insideGate = (node: Node) => {
  for (let p = node.parent; p; p = p.parent) {
    if (p.type === "atrule" && p.name === "media" && /hover/.test(p.params ?? "")) return true;
    if (p.type === "atrule" && /keyframes$/.test(p.name ?? "")) return true;
  }
  return false;
};

// The few parts of PostCSS this plugin touches, so the web app needs no PostCSS types of its own.
interface Node {
  type: string;
  name?: string;
  params?: string;
  parent?: Node;
}
interface Rule extends Node {
  selector: string;
  selectors: string[];
  clone(over: { selectors: string[] }): Rule;
  each(fn: (n: { type: string; prop?: string }) => void): void;
  after(...n: unknown[]): void;
  replaceWith(...n: unknown[]): void;
}
interface Gate extends Node {
  append(n: unknown): void;
  after(...n: unknown[]): void;
}
type Helpers = { AtRule: new (o: { name: string; params: string }) => Gate };

export default function touchPlugin() {
  return {
    postcssPlugin: "pemblo-touch",
    Once(root: { walkRules(fn: (r: Rule) => void): void }, { AtRule }: Helpers) {
      const rules: Rule[] = [];
      root.walkRules((rule) => {
        if (hasHover(rule.selector) && !insideGate(rule)) rules.push(rule);
      });
      for (const rule of rules) {
        const hover = rule.selectors.filter(hasHover);
        const rest = rule.selectors.filter((s) => !hasHover(s));
        const gate = new AtRule({ name: "media", params: GATE });
        const gated = rule.clone({ selectors: hover });
        gate.append(gated);
        const press: Rule[] = [];
        const decls: { type: string; prop?: string }[] = [];
        rule.each((n) => decls.push(n));
        const colourOnly = decls.length > 0 && decls.every((n) => n.type === "decl" && PRESS_SAFE.has(n.prop ?? ""));
        if (colourOnly && !hover.some((s) => s.includes("::"))) {
          const active = rule.clone({ selectors: hover.map(toActive) });
          press.push(active);
        }
        if (rest.length) rule.selectors = rest;
        const target = rest.length ? rule : null;
        if (target) {
          target.after(gate);
          for (const p of press.reverse()) gate.after(p);
        } else {
          rule.replaceWith(gate, ...press);
        }
      }
    },
  };
}
touchPlugin.postcss = true as const;

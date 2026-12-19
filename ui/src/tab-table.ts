// A reply that lays a table out with tabs (rows of cells split by tab characters) is drawn as a real table:
// a run of three or more lines with the same number (two or more) of tab-separated cells becomes a Markdown table.
// Fenced code is left as it is, and so is anything that is not a clean grid.

const cells = (line: string): string[] => line.split("\t").map((c) => c.trim().replace(/\|/g, "\\|"));

export function tabTables(text: string): string {
  if (!text.includes("\t")) return text;
  const lines = text.split("\n");
  const out: string[] = [];
  let fenced = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] as string;
    if (/^\s*(```|~~~)/.test(line)) {
      fenced = !fenced;
      out.push(line);
      continue;
    }
    const width = fenced || line.startsWith("\t") ? 0 : cells(line).length;
    if (width < 2) {
      out.push(line);
      continue;
    }
    let end = i;
    while (
      end + 1 < lines.length &&
      !/^\s*(```|~~~)/.test(lines[end + 1] as string) &&
      cells(lines[end + 1] as string).length === width &&
      !(lines[end + 1] as string).startsWith("\t")
    )
      end++;
    // Two lines like "Label:\tvalue" are prose, not a table: a header and at least two rows are needed.
    if (end - i < 2) {
      out.push(line);
      continue;
    }
    const rows = lines.slice(i, end + 1).map(cells);
    if (out.length && out[out.length - 1]?.trim()) out.push("");
    out.push(`| ${(rows[0] as string[]).join(" | ")} |`, `| ${(rows[0] as string[]).map(() => "---").join(" | ")} |`);
    for (const r of rows.slice(1)) out.push(`| ${r.join(" | ")} |`);
    if (lines[end + 1]?.trim()) out.push("");
    i = end;
  }
  return out.join("\n");
}

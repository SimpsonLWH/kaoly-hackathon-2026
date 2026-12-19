import { useQuery } from "./backend/react";
import { Component, type ReactNode } from "react";
import type { Id } from "./backend/data-model";
import { api } from "./data/backend";
import { type InventoryRow, inventoryLine, inventoryRows, type ToolSeen } from "./tool-inventory-model";

/** What a thread's tools are, by app: each with what it reads, drafts and does. Null `tools` while loading. */
export function ToolInventoryView({ tools }: { tools: ToolSeen[] | null }) {
  if (tools === null) return <p className="tp-muted">Loading…</p>;
  const rows: InventoryRow[] = inventoryRows(tools);
  if (rows.length === 0) return <p className="tp-muted">Nothing is switched on for this thread yet.</p>;
  return (
    <ul className="tool-inventory" aria-label="What Pemblo can use here">
      {rows.map((row) => (
        <li key={row.app} className="tool-inventory-row">
          <span className="tool-inventory-app">{row.app}</span>
          <span className="tp-muted">{inventoryLine(row)}</span>
        </li>
      ))}
    </ul>
  );
}

/** The tools this thread's latest run was shown, live. Until Split has started on the thread there is no run to ask. */
export function ToolInventory({ threadId }: { threadId: string }) {
  const run = useQuery(api.runs.latest, { threadId: threadId as Id<"threads"> });
  const tools = useQuery(api.toolInventory.forRun, run ? { runId: run._id } : "skip");
  if (run === null) return <p className="tp-muted">This shows once Pemblo has started on this thread.</p>;
  return <ToolInventoryView tools={run === undefined || tools === undefined ? null : (tools as ToolSeen[])} />;
}

// The live queries throw when the backend refuses them, which would otherwise take the whole thread down with it. A failing
// list shows one plain line and the rest of the details card carries on.
class ListBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) return <p className="tp-muted">Couldn't load this right now.</p>;
    return this.props.children;
  }
}

/** The list for a thread, safe to place inside the details card. */
export function ThreadToolInventory({ threadId }: { threadId: string }) {
  return (
    <ListBoundary>
      <ToolInventory threadId={threadId} />
    </ListBoundary>
  );
}

import { Component, type ReactNode } from "react";
import { useAgentLook } from "./agent-look";
import type { RoutineRun } from "./data/routine-runs";
import { useRoutineRuns } from "./data/routine-runs";
import { useRoutineTools } from "./data/routine-tools";
import { PowersFrame } from "./powers-frame";
import { go } from "./router";
import { RoutineToolsView } from "./routine-tools-view";

/** A routine that isn't there (deleted, or not yours) makes the live list throw; say so in a line instead of a blank page. */
class Gone extends Component<{ children: ReactNode }, { gone: boolean }> {
  override state = { gone: false };
  static getDerivedStateFromError() {
    return { gone: true };
  }
  override render() {
    if (!this.state.gone) return this.props.children;
    return (
      <div className="settings-page routine-tools">
        <p className="row-detail">That routine isn't here any more.</p>
        <button type="button" className="routine-tools-back" onClick={() => go({ name: "powers", tab: "routines" })}>
          Back to your routines
        </button>
      </div>
    );
  }
}

/** The runs list is extra: if it can't be read, the page shows without it. */
class Quiet extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function WithRuns({ id, render }: { id: string; render: (runs: RoutineRun[] | null) => ReactNode }) {
  return render(useRoutineRuns(id));
}

function Live({ id }: { id: string }) {
  const { rows, name, problem, busy, change } = useRoutineTools(id);
  const pemble = useAgentLook();
  const view = (runs: RoutineRun[] | null | undefined) => (
    <RoutineToolsView
      routineId={id}
      {...(name ? { name } : {})}
      rows={rows ?? null}
      problem={problem}
      busy={busy}
      onMode={(row, mode) => change(row.tool, mode)}
      pemble={pemble}
      runs={runs}
    />
  );
  return (
    <Quiet fallback={view(undefined)}>
      <WithRuns id={id} render={view} />
    </Quiet>
  );
}

/** A routine's advanced page, live. */
export function RoutineToolsPage({ id }: { id: string }) {
  return (
    <PowersFrame lit="routines">
      <div className="powers-page">
        <Gone key={id}>
          <Live id={id} />
        </Gone>
      </div>
    </PowersFrame>
  );
}

import { type CSSProperties, useState } from "react";
import { approvalMenu, MODE_NAMES } from "../thread-panel-model";
import type { AgentMode } from "../types";
import { AGENT, ME } from "./data";
import { AgentMessage, AppFrame, ThreadsColumn, ThreadView } from "./shell";

// A thread in the live app's frame, with the composer's approval-level menu. ?mock=access; &mode=strict starts on Strict.
// Nothing is saved anywhere.

export function AccessMock({ params }: { params: URLSearchParams }) {
  const [mode, setMode] = useState<AgentMode>(params.get("mode") === "strict" ? "strict" : "auto");
  return (
    <AppFrame>
      <div className="threads has-thread" style={{ "--side-w": "300px", "--side-open-w": "300px" } as CSSProperties}>
        <ThreadsColumn activeTitle="Northwind renewal reply" />
        <div className="threads-main">
          <ThreadView
            title="Northwind renewal reply"
            composerPlaceholder={`Reply to ${AGENT}`}
            privacy={{ label: MODE_NAMES[mode], menu: approvalMenu(mode, setMode) }}
          >
            <AgentMessage at="9:20 AM">
              <p>
                Hi {ME.first}, Priya is waiting on your seat count for the renewal. I drafted a reply with 40 seats at
                the current rate. Want me to send it?
              </p>
            </AgentMessage>
          </ThreadView>
        </div>
      </div>
    </AppFrame>
  );
}

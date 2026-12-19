import { api } from "./backend/api";
import { useQuery } from "./backend/react";
import { useMood, usePendingCount, usePendingKind, type FaceKey, type Mood } from "./agent-mood";
import { AgentFace } from "./agent-face";
import { BEAN, mascotUrl } from "./agent-accent";
import { go } from "./router";
import "./agent-status.css";

export type AgentState = "needs" | "working" | "done" | "ready" | "off";

export function statusOf(mood: Mood, opts?: { hired?: boolean }): { state: AgentState; label: string } {
  if (opts?.hired === false) return { state: "off", label: "Not hired" };
  if (mood === "waiting") return { state: "needs", label: "Needs you" };
  if (mood === "working" || mood === "talking" || mood === "listening") return { state: "working", label: "Working" };
  if (mood === "happy") return { state: "done", label: "Done" };
  return { state: "ready", label: "Ready" };
}

export const JOB: Record<FaceKey, string> = {
  tom: "Prices repair quotes",
  billing: "Finds visits never invoiced",
  dispatch: "Books accepted jobs",
  parts: "Chases parts for stuck jobs",
};

const NAME: Record<FaceKey, string> = {
  tom: "Tom",
  billing: "Billing chaser",
  dispatch: "Dispatch",
  parts: "Parts coordinator",
};

const WORKING_LINE: Record<FaceKey, string> = {
  tom: "Pricing a quote",
  billing: "Checking invoices",
  dispatch: "Booking a technician",
  parts: "Chasing a part",
};

const THREAD: Partial<Record<FaceKey, string>> = {
  billing: "thread_billing",
  dispatch: "thread_dispatch",
  parts: "thread_parts",
};

function pendingMessage(count: number, kind: string | null): string | null {
  if (count < 1) return null;
  const item = kind === "quote" ? "quote" : kind === "invoice_draft" ? "invoice" : null;
  if (!item) return null;
  return `${count} ${item}${count === 1 ? "" : "s"} ${count === 1 ? "needs" : "need"} your OK`;
}

export function AgentStatus({
  face,
  hired,
  variant = "pill",
}: {
  face: FaceKey;
  hired?: boolean;
  variant?: "pill" | "bubble";
}) {
  useQuery(api.teamsJoin.listRequestsAwaitingMyReview, {});
  const mood = useMood(face);
  const count = usePendingCount(face);
  const kind = usePendingKind(face);
  const { state, label } = statusOf(mood, { hired });
  const pillLabel = state === "needs" && count > 1 ? `${label} · ${count}` : label;
  const needs = pendingMessage(count, kind);
  const bubbleLabel =
    state === "needs" ? needs ?? "Needs your OK" : state === "working" && mood === "working" ? WORKING_LINE[face] : label;

  if (variant === "pill") {
    return (
      <span className="agent-status agent-status--pill" data-state={state} aria-label={pillLabel}>
        <span className="agent-status-dot" aria-hidden="true" />
        {pillLabel}
      </span>
    );
  }

  return (
    <span className="agent-status agent-status--bubble" data-state={state} aria-label={bubbleLabel}>
      {state === "needs" && <span className="agent-status-text">{bubbleLabel}</span>}
      {state === "working" &&
        (mood === "working" ? (
          <>
            <span className="agent-status-text">{WORKING_LINE[face]}</span>
            <span className="agent-status-typing" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
          </>
        ) : (
          <span className="agent-status-text">{label}</span>
        ))}
      {state === "done" && <span className="agent-status-text">Done ✓</span>}
      {state === "ready" && (
        <span className="agent-status-zzz" aria-hidden="true">
          <i>z</i>
          <i>Z</i>
          <i>z</i>
        </span>
      )}
      {state === "off" && <span className="agent-status-text">{label}</span>}
    </span>
  );
}

export function AgentRoleBadge({ face, mood }: { face: FaceKey; mood: Mood }) {
  return (
    <span className="agent-role-badge" data-agent-mood={mood} aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        {face === "tom" && (
          <>
            <path d="M3 13v-1a9 9 0 0 1 18 0v1" />
            <rect x="2.5" y="12" width="4" height="7" rx="1.5" />
            <rect x="17.5" y="12" width="4" height="7" rx="1.5" />
            <path d="M18 19a3 3 0 0 1-3 3h-2" />
          </>
        )}
        {face === "billing" && (
          <>
            <path d="M5 2.5v19l2.3-1.4 2.3 1.4 2.4-1.4 2.3 1.4 2.4-1.4 2.3 1.4V2.5l-2.3 1.4-2.4-1.4-2.3 1.4-2.4-1.4-2.3 1.4L5 2.5Z" />
            <path d="M8.5 8h7M8.5 12h7M8.5 16h4" />
          </>
        )}
        {face === "dispatch" && (
          <>
            <path d="M2 6h12v11H2zM14 10h4l4 4v3h-8" />
            <circle cx="6" cy="18" r="2" />
            <circle cx="18" cy="18" r="2" />
          </>
        )}
        {face === "parts" && (
          <path d="M14.3 6.2a4.4 4.4 0 0 0-5.8 5.8L3 17.5 6.5 21l5.5-5.5a4.4 4.4 0 0 0 5.8-5.8L15 12.5 11.5 9l2.8-2.8Z" />
        )}
      </svg>
    </span>
  );
}

function AgentStripRow({ face, hired }: { face: FaceKey; hired?: boolean }) {
  const mood = useMood(face);
  const { state } = statusOf(mood, { hired });
  const thread = THREAD[face];
  const content = (
    <>
      <span className="agent-strip-face" data-agent-mood={mood} aria-hidden="true">
        <AgentFace face={face} size={40} label={`${NAME[face]} face`} fallback={<img src={mascotUrl(BEAN.slug)} alt="" width={40} height={40} />} />
        <AgentRoleBadge face={face} mood={mood} />
      </span>
      <span className="agent-strip-copy">
        <span className="agent-strip-name">{NAME[face]}</span>
        <span className="agent-strip-job">{JOB[face]}</span>
      </span>
      <AgentStatus face={face} hired={hired} variant="bubble" />
    </>
  );

  return thread ? (
    <button
      type="button"
      className="agent-strip-row"
      data-agent-state={state}
      onClick={() => go({ name: "job", id: thread })}
    >
      {content}
    </button>
  ) : (
    <div className="agent-strip-row" data-agent-state={state}>
      {content}
    </div>
  );
}

export function AgentStrip() {
  const parts = useQuery(api.kaoly.partsHire, {}) as { hired: boolean; at: number | null } | null | undefined;

  return (
    <section className="agent-strip" aria-label="AI employees">
      {(["tom", "billing", "dispatch", "parts"] as const).map((face) => (
        <AgentStripRow key={face} face={face} hired={face === "parts" ? parts?.hired : undefined} />
      ))}
    </section>
  );
}

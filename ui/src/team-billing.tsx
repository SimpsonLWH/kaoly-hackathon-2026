import { useState } from "react";
import { useBilling } from "./data/billing";
import { type MyTeam, useTeamBilling, useTeamView } from "./data/teams";
import { LoadBoundary } from "./load-boundary";
import { Button } from "./ui";

// The Team billing page: the plan and the seats (convex/teamBilling.ts). Only for people who may manage billing.
// Teams do not pool credits (docs/specs/step-9/team-billing.md): "Pick a plan" lists the credit packs, and the manager buys them for their own account.

export function TeamBilling(props: { team: MyTeam }) {
  return (
    <LoadBoundary>
      <Body team={props.team} />
    </LoadBoundary>
  );
}

function Body(props: { team: MyTeam }) {
  const { details } = useTeamView(props.team.teamId);
  const allowed = details?.abilities.includes("billing.manage") ?? false;
  const billing = useTeamBilling(props.team.teamId, allowed);
  return (
    <>
      <h1 className="team-page-title">Team billing</h1>
      <p className="team-lede-inline">Manage this team's plan and billing.</p>
      {details && !allowed && <p className="empty">Only people the team has allowed can manage billing.</p>}
      {allowed && !billing && <p className="empty">Loading…</p>}
      {billing && (
        <section className="team-plan-card" aria-label="Team plan">
          <h2 className="team-section-title">Team plan</h2>
          <p className="team-plan-name">{billing.planName}</p>
          <p className="row-detail">
            {billing.seats} {billing.seats === 1 ? "member" : "members"}. Members use their own plans and credits.
          </p>
          <Packs />
        </section>
      )}
    </>
  );
}

function Packs() {
  const { packs, buy } = useBilling();
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  if (!packs || packs.length === 0) return <p className="row-detail">Paid plans aren't available yet.</p>;
  return (
    <>
      <h3 className="team-section-title">Pick a plan</h3>
      <p className="row-detail">Credits go to your own account, and each member uses their own.</p>
      {packs.map((p) => (
        <p key={p.slug} className="row-detail">
          {p.name}, {p.credits.toLocaleString("en-GB")} credits{" "}
          <Button
            disabled={busy !== null}
            onClick={async () => {
              setBusy(p.slug);
              setProblem(null);
              const wrong = await buy(p.slug);
              setBusy(null);
              if (wrong) setProblem(wrong);
            }}
          >
            {busy === p.slug ? "Opening…" : `Buy for $${(p.priceCents / 100).toFixed(p.priceCents % 100 ? 2 : 0)}`}
          </Button>
        </p>
      ))}
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </>
  );
}

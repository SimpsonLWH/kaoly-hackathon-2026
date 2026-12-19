import { useState } from "react";
import { useBilling } from "./data/billing";
import { Group, NumberInput, Row } from "./settings-parts";
import { Button } from "./ui";

// Your plan: what is left this month, and buying more credits (docs/specs/billing.md). Payment happens on Stripe's page.

const dollars = (cents: number) => `$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const date = (at: number) => new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "long" });
const MAX_BUDGET = 50; // mirrors MAX_OVERAGE_BUDGET_USD; the server holds the real limit and says so
const count = (n: number) => n.toLocaleString("en-GB");

export function BillingPage() {
  const { credits, packs, trial, buy, setBudget } = useBilling();
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const paid = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("paid") === "1";

  async function choose(slug: string) {
    if (busy) return;
    setBusy(slug);
    setProblem(null);
    const wrong = await buy(slug);
    setBusy(null);
    if (wrong) setProblem(wrong);
  }

  async function saveBudget(n: number) {
    setProblem(null);
    const wrong = await setBudget(n);
    if (wrong) setProblem(wrong);
  }

  if (credits === undefined || packs === undefined) return <p className="empty">Loading…</p>;
  return (
    <>
      {paid && <p className="lead settings-lead">Thanks. Your credits show here within a minute.</p>}
      <Group title="This month">
        <Row label="Plan">
          <span className="settings-value">{cap(credits.plan)}</span>
        </Row>
        <Row label="Credits left">
          <span className="settings-value">{count(credits.credits)}</span>
        </Row>
        <Row label="Used">
          <span className="settings-value">
            {count(credits.usedCredits)} of {count(credits.monthCredits)}
          </span>
        </Row>
        {trial && (
          <Row label="Trial">
            <span className="settings-value">{`${cap(trial.plan)} until ${date(trial.until)}`}</span>
          </Row>
        )}
        {credits.promoCredits > 0 && (
          <Row label="Bought or given">
            <span className="settings-value">{count(credits.promoCredits)}</span>
          </Row>
        )}
      </Group>
      {credits.overageAllowed && (
        <Group title="Extra credits" foot="Pemblo stops when this runs out. Set it to 0 for no extra credits.">
          <Row label="Monthly budget" detail="Used only after this month's credits are gone.">
            <NumberInput
              label="Extra credits budget in dollars"
              value={credits.overageBudgetDollars ?? 0}
              min={0}
              max={MAX_BUDGET}
              unit="$"
              onCommit={saveBudget}
            />
          </Row>
        </Group>
      )}
      {packs.length > 0 && (
        <Group title="Buy credits" foot="You pay on the payment page, then come straight back here.">
          {packs.map((p) => (
            <Row key={p.slug} label={p.name} detail={`${count(p.credits)} credits`}>
              <Button disabled={busy !== null} onClick={() => choose(p.slug)}>
                {busy === p.slug ? "Opening…" : `Buy for ${dollars(p.priceCents)}`}
              </Button>
            </Row>
          ))}
        </Group>
      )}
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </>
  );
}

# Company agents and small ML: proposed roles

**Yes—the shared company agent could use small ML models to decide where to focus, while language-model agents carry out the work.** That fits the hackathon’s aim of increasing what the existing team can accomplish without hiring.

I would frame it as **“a shared workspace where humans and virtual coworkers turn company information into completed tasks.”** Company-wide chat is the interface; completing useful work is the product.

## Where a small model helps

| Application | Available training material | Useful prediction |
|---|---|---|
| **Quote prioritization** | 4,864 quotes, outcomes, dates, source, category, customer history | Likelihood of acceptance within a defined period |
| **Collections prioritization** | 41,324 invoices, due dates, payment dates, customer history | Risk an invoice remains unpaid past a defined deadline |
| **Repair preparation** | 54,219 historical visits, outcomes, equipment/history where linkable | Risk a breakdown will not be resolved on that visit |

These are candidates to evaluate, not models we have already trained. A small logistic regression or boosted-tree model could be sufficient. Each needs a chronological test against simple rules. A payment-risk model predicts delay, not whether a reminder will fix it; a repair model needs information available before dispatch.

## How it fits the multiplayer agent

Imagine a shared quote conversation:

1. A technician flags a replacement requirement.
2. The company brain retrieves the machine, customer, contract, and relevant history.
3. A small model supplies an acceptance estimate; deadlines, waiting time, and value also inform priority.
4. A virtual quote assistant assembles available pricing and drafts the offer, asking for missing details.
5. A human handles the judgment that remains; a follow-up agent tracks the response and updates the shared case.

Everyone sees the same task, its owner, source evidence, and current state. Agents should have explicit responsibilities and deliverables, rather than merely different names in a chat.

For example, the system could assign a virtual assistant **“find the missing equipment details and prepare this quote”** while directing a human estimator to the complex installation that needs their expertise.

## Can it select the best next ROI task?

**Eventually, but we cannot honestly train a company-wide ROI optimizer from the current exports.** We lack reliable task-level effort, margins, and evidence of how much a particular intervention changes the outcome.

The eventual objective would be:

> Expected additional profit caused by an action, divided by the scarce human time it requires.

That differs from ranking by contract size or acceptance probability. A likely buyer may need no help; a smaller opportunity may need only a two-minute clarification to close.

For version one, use an explained priority combining **value at stake, urgency, age, estimated effort, and model confidence**. Mark assumptions clearly, keep service commitments mandatory, and distinguish sales opportunities from cash collection. As the product records actions, time spent, and outcomes, it creates better training data for future prioritization.

## Recommended first build

**One shared quote workspace, one small acceptance model, and two virtual roles: quote preparation and follow-up.** Compare the model with oldest-first and largest-first ranking before relying on it.

The virtual workers fit the no-hiring constraint as software assistance. They can absorb administrative work; they cannot supply missing physical technician capacity. The stronger demo is a real quote progressing across people and agents—not the number of agents running.

This remains a proposed direction. No model or application has been built yet.

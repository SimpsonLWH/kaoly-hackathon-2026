# data/demo — DV26-01718 exhibit for the Tom quote-desk beat

Source-backed record for the stage beat: Tom finds a priced draft that never
went out, asks the named drafter whether it is still valid, and moves it to
the approval queue on confirmation.

| File | What it is |
|---|---|
| `dv26-01718-exhibit.md` | the verified record, the three-step beat, say / don't say |
| `dv26-01718-exhibit.json` | same facts, machine-readable (`quote`, `drafter`, `beat`, `do_not_claim`) |

## Source fields (do not edit or re-derive)

- `data/commerce/devis.csv` → `devis_id = DV26-01718`: agence Gennevilliers,
  objet Remplacement équipement, date_demande 2026-11-25, montant_ht 8963.75,
  statut `a_envoyer`, no date_envoi, no date_reponse, origine commercial,
  redige_par E013, no intervention_liee.
- `data/rh/salaries.csv` → `matricule = E013`: Bruno Guillot, Commercial
  terrain, Gennevilliers.

## Cautions for the app and the stage

- The €8,963.75 HT is the **recorded total, not verified or recomputed**.
  The record has no line items and no linked machine.
- Do not infer which machines it covers or why it was never sent.
- The reply is a **Simulated reply (demo only)** on the existing reply path;
  any example machine or scope stays marked simulated, never written back as
  source data.
- The approval queue is for human review only: not approval, not clearance
  to send. The draft stays unsent.
- Do not claim verified prices, recovered revenue (no "€8,964 recovered"),
  or a prevented delay.

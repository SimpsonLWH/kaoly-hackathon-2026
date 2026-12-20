#!/usr/bin/env bash
# Reproduce the whole quote-risk chain from the repo root (ml/ worktree).
# Usage: bash ml/scripts/run_all.sh
set -euo pipefail
cd "$(dirname "$0")/../.."

PY="${PY:-.venv/bin/python}"
"$PY" ml/scripts/audit_data.py
"$PY" ml/scripts/run_validation_tuning.py
"$PY" ml/scripts/run_locked_replay.py
"$PY" ml/scripts/build_export.py
"$PY" -m pytest ml/tests -q
node --test ml/examples/quote_risk_import.test.mjs

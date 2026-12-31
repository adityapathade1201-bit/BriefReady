# BriefReady Evaluation Suite

This directory contains the reproducible AI evaluation dataset, ground-truth annotation rubric, single-prompt baseline runner, BriefReady pipeline runner, and metrics calculator for Phase 9.

## Structure

- `datasets/development.json` — 30 synthetic development cases with ground-truth annotations.
- `datasets/heldout.json` — 20 held-out synthetic evaluation cases with ground-truth annotations (frozen before evaluation).
- `rubrics/annotation-guide.md` — Ground-truth annotation rules and semantic matching rubric.
- `scripts/register-alias.mjs` — Node 26 ESM hook resolving `@/*` TypeScript imports.
- `scripts/run-baseline.ts` — Single-prompt Gemini evaluation baseline (same model, no deterministic quotation check or semantic verification gate).
- `scripts/run-briefready.ts` — Actual BriefReady extraction + deterministic evidence check + semantic verification + brief assembly pipeline.
- `scripts/calculate-metrics.ts` — Computes precision, recall, unsupported confirmations, quotation validity, exclusion leakage, duplicate questions, latency, and generates `metrics.json`, `comparison.csv`, and SVG charts.
- `results/` — Raw evaluation outputs (`baseline-results.json`, `briefready-results.json`, `metrics.json`, `comparison.csv`, and SVG charts).

## Running (Quota-Aware)

Requires `GEMINI_API_KEY` in `.env.local` or the environment. Use `--limit` and `--delay-ms` to pace calls safely within your Gemini API quota.

```powershell
# Pilot (3 cases from development set)
node --import ./evaluation/scripts/register-alias.mjs evaluation/scripts/run-baseline.ts --dataset=development --limit=3 --delay-ms=2500
node --import ./evaluation/scripts/register-alias.mjs evaluation/scripts/run-briefready.ts --dataset=development --limit=3 --delay-ms=2500

# Full held-out run
node --import ./evaluation/scripts/register-alias.mjs evaluation/scripts/run-baseline.ts --dataset=heldout --delay-ms=3000
node --import ./evaluation/scripts/register-alias.mjs evaluation/scripts/run-briefready.ts --dataset=heldout --delay-ms=3000

# Calculate metrics & charts
node --import ./evaluation/scripts/register-alias.mjs evaluation/scripts/calculate-metrics.ts --dataset=heldout
```

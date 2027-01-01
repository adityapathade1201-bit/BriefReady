# Phase 10C Scientific Evaluation Report

- **Dataset**: `evaluation/datasets/phase10c-fresh.json` (v1.1.0, **12 fresh synthetic challenge cases**, **42 atomic confirmed ground-truth claims**)
- **Frozen SHA-256 Hashes**:
  - `phase10c-fresh.json`: `BEFF5BEE252A52C41D333AC51A02C76D5C3E97516042A2F51419A1F9A305009D`
  - `phase10c-annotation-guide.md`: `EC8BA5DC3820761800480FB7CAA99EC26DBF77B5AA1B29C8778E9AFC241B7B7A`
  - `ground-truth-review.csv`: `3B681234AFB7A07E5EBEB5ED81AD77C9A67B0F53AFBBB4E6CA255F5E08C613FA`
- **Model**: `gemini-3.5-flash-lite` (same model, same inputs, same temperature `0.1`)
- **Review Status**: `AUTOMATED_ONLY_PENDING_OWNER_REVIEW` — anonymized, shuffled claim judgments are in `evaluation/results/phase10c/claim-review.csv` (`System_Alpha` vs. `System_Beta`) and are **not** claimed as human-reviewed until the owner completes review.
- **Challenge Set Caveat**: This 12-case set is a targeted challenge set covering known failure modes, not an unbiased real-world sample; no statistical significance is claimed from `N = 12`.

## 1. End-to-End Results (All 12 Attempted Cases)

| Metric | Single-Prompt Baseline | BriefReady Pipeline |
|---|---:|---:|
| Completed / Failed Cases | 10 / 2 (`p10c-07`, `p10c-08`) | **12 / 0** |
| True Positives (TP) | 29 | **34** |
| Duplicate Predictions | 0 | 0 |
| Unsupported Confirmations (Automated) | 5 | 7 |
| Confirmed Precision | **85.3%** (29 / 34) | 82.9% (34 / 41) |
| Confirmed Recall (E2E) | 69.0% (29 / 42) | **81.0%** (34 / 42) |
| Confirmed F1 (E2E) | 76.3% | **81.9%** |
| Conflict Cases Detected | 0 / 1 (`p10c-07` crashed) | **1 / 1** (`p10c-07`) |
| Exclusion Leakage | 0 | 0 |
| Exact Quotation Validity | 100.0% (39 / 39) | **100.0%** (49 / 49) |
| Source-Offset Integrity (`slice === quote`) | N/A | **100.0%** (49 / 49) |
| Mean / Median Latency | 2,923 ms / 3,374 ms | 4,171 ms / 4,089 ms |
| Attempted Provider Calls (Succ / Fail / Retries) | 12 (10 / 2 / 0) | 24 (24 / 0 / 0) |

## 2. Common Completed Cases (`10 / 12`, excluding `p10c-07` & `p10c-08`)

On the 10 cases completed by both systems (`p10c-01`–`p10c-06`, `p10c-09`–`p10c-12`), both Baseline and BriefReady scored identically on automated atomic matching: **85.3% Precision** (`29/34`), **85.3% Recall** (`29/34`), **85.3% F1**, **5** automated unsupported confirmations, and **0** exclusion leakage. BriefReady additionally provided **100.0%** (`41/41`) verified character-offset integrity (`N/A` for Baseline), at `+1,280 ms` mean latency (`4,203 ms` vs `2,923 ms`).

## 3. Honest Failure & Automated-Scorer Notes

- **Baseline Failures**: `p10c-07` failed with `SCHEMA_OR_JSON_ERROR` (`conflicts[0]` returned an object instead of string); `p10c-08` failed with `PROVIDER_ERROR` (Gemini `503` high demand).
- **Automated Matcher False Negatives in `claim-review.csv`**: Inspecting the `UNSUPPORTED` rows in `claim-review.csv` shows that both systems' valid budget/deadline titles (e.g., `"Project budget"`, `"Phase 1 prototype deadline"`, `"Development budget allocation"`) were flagged `UNSUPPORTED` by the automated title-only matcher because the numeric/date values live in the `quotation` rather than the `title`, and `"Log call outcomes"` vs `"Call outcome logging feature"` failed strict stem overlap.
- **Proposed AI-Assisted Semantic Review (`proposed-claim-review.csv`, Pending Owner Confirmation)**: Re-scoring the 12 semantically valid claims via `evaluation/scripts/score-phase10c-proposed.ts` yields `evaluation/results/phase10c/proposed-reviewed-metrics.json` (**Baseline**: `TP=34, FP=0, FN=8`, Recall `81.0%`; **BriefReady**: `TP=41, FP=0, FN=1`, Recall `97.6%`), labeled `AI_ASSISTED_SEMANTIC_REVIEW_PENDING_OWNER_CONFIRMATION` (not independent human review). Original `claim-review.csv` and `metrics.json` remain untouched.

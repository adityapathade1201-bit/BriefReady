# Phase 10C Completion Report — Scientific Evaluation, Real Infrastructure Validation, and Release Readiness

- **Branch**: `phase-10c-scientific-validation` (from `phase-10b-reliability-hardening` `54528e1`; `main` and `v1.0.0` untouched)
- **Dataset**: `evaluation/datasets/phase10c-fresh.json` (v1.1.0, 12 cases, 42 atomic confirmed claims, owner-approved and frozen before evaluation)

## 1. Summary of Outcomes

- **Live Redis Integration (`briefready-redis`)**: Verified both the actual production `checkDistributedQuota` + `ATOMIC_RESERVE_LUA` + `ZREM` path and isolated namespace primitives (`PING -> PONG`, atomic reservation, rejected requests do not increment quota, competing last-lease mutual exclusion, expired lease pruning, daily quota enforcement, full cleanup). See `docs/LIVE_REDIS_VERIFICATION.md`.
- **Scientific Evaluation (12 Fresh Cases, `gemini-3.5-flash-lite`)**:
  - End-to-End: BriefReady **12/12** (`Verified`), Recall **81.0%** (`34/42`), F1 **81.9%**, Conflict Detection **1/1**, Offset Integrity **100.0%** (`49/49`), Exclusion Leakage **0** vs. Baseline **10/12** (`2` errors: `p10c-07` schema crash, `p10c-08` `503`), Recall **69.0%** (`29/42`), F1 **76.3%**, Conflict Detection **0/1**.
  - Common Completed (`10/12`): Both systems scored **85.3%** Precision/Recall/F1 (`29/34`) under automated title matching; anonymized `evaluation/results/phase10c/claim-review.csv` is ready for owner review.
- **Local Browser QA & PDF**: Verified landing page, offline demo, print preview, A4 PDF (`docs/release-evidence/phase10c/phase10c-candidate-brief.pdf`), and `320px/375px/768px/1024px/1440px` viewports (`hasOverflow: false`, `0` console/page errors).
- **Regression Suite**: `lint`, `typecheck`, `test` (`77/77`), `build`, `npm audit --omit=dev` (`0` vulnerabilities), and `test:e2e` (`6/6`) all passed.

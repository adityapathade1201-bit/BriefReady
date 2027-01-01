# Phase 9 Benchmark Audit (`docs/BENCHMARK_AUDIT.md`)

> **Classification Notice**: All Phase 9 benchmark numbers (`evaluation/results/metrics.json`, `evaluation/results/comparison.csv`, `docs/AI_BENCHMARK_RESULTS.md`) are **preliminary automated heuristic benchmark results**. They are preserved untouched as historical artifacts and are **not** claimed as independently human-validated accuracy.

## 1. Identified Methodological Flaws in Phase 9 Scoring (`evaluation/scripts/calculate-metrics.ts`)

1. **Non-Equivalent Input Text to Matcher**:
   - Baseline predictions were scored using `c.title` only, whereas BriefReady predictions were scored using `${c.title} ${c.description}`, giving BriefReady extra tokens for keyword overlap.
2. **Keyword-Overlap False Matches & Negation Blindness**:
   - `STOP_WORDS` stripped negation words (`"not"`, `"no"`, `"exclude"`) and domain nouns (`"website"`, `"app"`, `"portal"`, `"budget"`).
   - `semanticMatch` accepted any pair with `intersection >= 1 && (recall >= 0.4 || precision >= 0.4)` (or `raw overlap >= 1` when token sets emptied), which can falsely match opposite or unrelated claims.
3. **Missing Numeric, Currency, and Date Verification**:
   - `semanticMatch` did not verify that numbers (`25,000` vs. `40,000`), currencies (`₹` vs. `$`), or calendar dates (`May 1` vs. `June 20`) matched ground truth.
4. **Duplicate / Compound Claim Forgiveness**:
   - When a predicted item matched an already-matched `expectedConfirmed` item, `calculate-metrics.ts` fell back to `gt.expectedConfirmed.some(...)`, avoiding an unsupported penalty even for redundant or split claims.
5. **Failed Requests Excluded from End-to-End Denominators**:
   - `if (item.status !== "ok") { failedCases++; continue; }` excluded failed cases (`held-04`, `held-10` in baseline; `held-11` in BriefReady) from recall denominators, conflating *conditional-on-success* recall with *end-to-end* recall.
6. **Imprecise Provider-Call & Retry Accounting on Errors**:
   - When `run-briefready.ts` threw an error before returning `responsePayload`, `providerCalls` defaulted to `1` even if extraction retried or verification failed after extraction succeeded.
7. **Subset Comparison Bias**:
   - Unpaired Phase 9 metrics compared `18/20` baseline cases against `19/20` BriefReady cases; Phase 10 added the `17/20` paired intersection, which excluded both conflict cases (`held-04`, `held-10`) because the baseline crashed on them.
8. **Quotation Validity vs. Offset Integrity**:
   - Baseline outputs quotation strings without character offsets, whereas BriefReady outputs both quotations and server-verified `[startOffset, endOffset]` spans. Phase 9 reported only substring presence (`requestText.includes(q)`), not `requestText.slice(startOffset, endOffset) === quotation`.

## 2. How Phase 10C Addresses These Flaws

- Introduces 12 fresh synthetic cases (`evaluation/datasets/phase10c-fresh.json`) with atomic ground-truth claims, decision scopes, numeric/date invariants, and prohibited unsupported confirmations.
- Separates **automated deterministic checks** (exact quotation, `slice(startOffset, endOffset)` integrity, exclusion leakage, conflict detection) from **anonymized atomic claim judgment records** (`evaluation/reviews/phase10c-claim-review.csv`) for actual owner review.
- Reports **both** common completed cases and end-to-end metrics across all 12 attempted cases.

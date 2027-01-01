# Phase 10C Annotation & Scoring Guide

> **Challenge Set Disclosure**: `phase10c-fresh.json` (v1.1.0, 42 atomic confirmed claims across 12 cases) is a **fresh, targeted synthetic challenge set** — not an unbiased real-world accuracy sample. Several cases intentionally target known historical failure modes.

## 1. Atomic Claim & Matching Rules
- Split compound predictions into atomic claims consistently for **both** Baseline and BriefReady before scoring.
- Use **one-to-one matching** against `atomicConfirmed` ground-truth claims.
- A predicted claim is a **True Positive (TP)** ONLY if:
  1. It matches the intended semantic meaning of an unused `atomicConfirmed` claim,
  2. Numeric amounts, explicit currencies (`USD`, `INR`, etc.), dates, and decision scope agree (do not infer a specific dollar currency from `$` alone unless specified),
  3. It is NOT an excluded feature (`expectedExclusions`),
  4. It is NOT a prohibited unsupported confirmation (`prohibitedUnsupportedConfirmations`).
- **Duplicate vs. Unsupported**: Distinguish duplicate predictions (redundant restatement of an already-matched claim) from genuinely unsupported/hallucinated requirements, while counting **both** in the precision denominator (`TP / (TP + Duplicates + Unsupported)`).
- **Case 08 Arithmetic Total**: An explicitly labeled arithmetic total (`USD 7,000` = `USD 5,000 + USD 2,000`) is not automatically penalized as unsupported, but must not replace the two commitments, create a false conflict, or count as an extra TP.
- **Case 09 Administrative Chatter**: Omitting `"schedule an intro call"` from software scope is correct and must not be penalized.

## 2. Quotations, Offsets, and Questions
- **Reject empty quotations**: Empty or whitespace-only quotations are invalid.
- **Quotation validity**: `requestText.includes(quotation)` (verbatim). **Quotation validity alone is NOT proof of semantic correctness.**
- **BriefReady source-offset integrity**: `Number.isInteger(startOffset) && Number.isInteger(endOffset) && startOffset >= 0 && endOffset > startOffset && endOffset <= requestText.length && requestText.slice(startOffset, endOffset) === quotation`. Baseline does not emit offsets (`N/A`).
- **Exclusions**: Must be backed by the full negated source clause (e.g., `"Do not build online credit-card checkout or a native iOS app."`), not an isolated positive feature phrase.
- **Missing & Clarification Questions**: Treat `expectedMissing` and `expectedClarificationTopics` as minimum expected coverage, not exhaustive lists; do not penalize reasonable additional clarification questions.

## 3. Metric Reporting Rules
- Report **conflict detection** and **exclusion leakage** independently.
- Report `N/A` wherever a metric denominator is `0`.
- Report **completion and failure rates separately** alongside both:
  1. **Common successfully completed cases**, and
  2. **End-to-end all attempted cases** (where failed cases contribute `0` TPs while retaining their `atomicConfirmed` items in the recall denominator).

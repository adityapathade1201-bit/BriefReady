# BriefReady Testing Guide

## Unit & Integration Tests (Vitest)

```bash
npm run test
```

Test suites (`tests/unit/`):
- `brief-schemas.test.ts` (8 tests) — Phase 0 `StructuredProjectBrief` & evidence-invariant schemas.
- `health-route.test.ts` (2 tests) — `GET /api/health` and server env validation.
- `pages.test.tsx` (2 tests) — Landing page and empty workspace rendering.
- `workspace-interactions.test.tsx` (3 tests) — Load Example, Clear confirmation, filtering, `<mark>` evidence highlights, missing evidence, conflicts, retry on error, `VerificationIncomplete`, and stale-result clearing.
- `source-checks.test.ts` (4 tests) — Verbatim quotation matching, offsets, rejected quotes, repeated quotes.
- `extraction-pipeline.test.ts` (5 tests) — Mocked extraction pipeline, retries, prompt injection, timeouts, rate limits.
- `semantic-verification.test.ts` (3 tests) — Empty candidate skip, unknown ID/malformed rejection, safe `VerificationIncomplete` fallback.
- `classification-and-brief.test.ts` (3 tests) — Confirmed/Unclear/Missing/Unsupported/Exclusion rules, deliverable filtering, deduplication, conflicting deadlines, and ambiguous modifier decomposition.
- `analyze-route.test.ts` (5 tests) — `POST /api/analyze` validation, error mapping, and verified response contract.

## End-to-End Tests (Playwright)

```bash
npm run test:e2e
```

Covers (`tests/e2e/foundation.spec.ts`, 4 tests):
- Landing page -> `/workspace` navigation.
- `GET /api/health` secret-free 200 check.
- Interactive workspace flow (Load Example, Analyze, filter, inspect highlighted evidence).
- Responsive zero-overflow checks at `375px`, `768px`, `1024px`, and `1440px`.

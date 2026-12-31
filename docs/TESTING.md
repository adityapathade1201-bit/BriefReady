# BriefReady Testing Guide

## Unit & Integration Tests (Vitest)

Run all unit & mocked integration tests:
```bash
npm run test
```

Test suites (`tests/unit/`):
- `brief-schemas.test.ts` — Phase 0 `StructuredProjectBrief` & evidence-invariant schemas (8 tests).
- `health-route.test.ts` — `GET /api/health` and server env validation (2 tests).
- `pages.test.tsx` — Landing page and `WorkspaceShell` rendering (2 tests).
- `source-checks.test.ts` — Verbatim quotation matching, offsets, rejected quotes, repeated quotes (4 tests).
- `extraction-pipeline.test.ts` — Mocked extraction pipeline, retries, prompt injection, timeouts, rate limits (5 tests).
- `semantic-verification.test.ts` — Empty candidate skip, unknown ID/malformed rejection, safe `VerificationIncomplete` fallback (3 tests).
- `classification-and-brief.test.ts` — Confirmed/Unclear/Missing/Unsupported/Exclusion rules, deliverable filtering, deduplication, and conflicting deadlines (2 tests).
- `analyze-route.test.ts` — `POST /api/analyze` validation, error mapping, and verified response contract (5 tests).

## End-to-End Tests (Playwright)

Requires Chromium browser binaries (`npx playwright install chromium`):
```bash
npm run test:e2e
```

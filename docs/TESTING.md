# BriefReady Testing Guide

## Unit & Integration Tests (Vitest)

```bash
npm run test
```

Test suites (`tests/unit/`, 13 files, 55 tests):
- `brief-schemas.test.ts` (8 tests)
- `health-route.test.ts` (2 tests)
- `pages.test.tsx` (2 tests)
- `workspace-interactions.test.tsx` (5 tests)
- `source-checks.test.ts` (4 tests)
- `extraction-pipeline.test.ts` (5 tests)
- `semantic-verification.test.ts` (3 tests)
- `classification-and-brief.test.ts` (3 tests)
- `analyze-route.test.ts` (5 tests)
- `editor-and-export.test.ts` (4 tests)
- `clarify-route.test.ts` (5 tests)
- `phase6-features.test.ts` (4 tests)
- `phase8-security-reliability.test.ts` (5 tests)

## End-to-End Tests (Playwright)

```bash
npm run test:e2e
```

Covers (`tests/e2e/foundation.spec.ts`, 6 tests):
- Landing page -> `/workspace` navigation.
- `GET /api/health` secret-free 200 check.
- Interactive workspace flow (Load Example, Analyze, filter, inspect highlighted evidence).
- Phase 4 editor & clarification loop on desktop and mobile (`375px`).
- Phase 6 offline demo, readiness dashboard, comparison, version history, and printable brief (with `Escape`-to-close).
- Responsive zero-overflow checks at `320px`, `375px`, `430px`, `768px`, `1024px`, `1280px`, `1440px`, and `1920px`.

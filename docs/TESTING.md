# BriefReady Testing Guide

## Unit & Component Tests (Vitest)

Configuration: `vitest.config.ts` (jsdom environment, `@testing-library/jest-dom`).

Run all unit tests:
```bash
npm run test
```

Current unit test suites (`tests/unit/`):
- `brief-schemas.test.ts` — Validates `OriginalProjectRequest`, `SourceEvidence`, `ExtractedRequirement` (Confirmed/Unclear/Missing rules), `ConfirmedDeliverableItem` (exclusion guard), `StructuredProjectBrief`, and `AnalysisResponse`.
- `health-route.test.ts` — Validates `GET /api/health` without `GEMINI_API_KEY`, confirms no secrets leak, and verifies `getAiServerConfig()` fails safely when unconfigured.
- `pages.test.tsx` — Validates landing page and `WorkspaceShell` rendering, accessible labels, disabled Phase 1 action, and empty state.

## End-to-End Tests (Playwright)

Configuration: `playwright.config.ts`.

Run E2E tests:
```bash
npm run test:e2e
```

Current E2E suite (`tests/e2e/foundation.spec.ts`):
- Landing page rendering and navigation to `/workspace`.
- `GET /api/health` response validation.
- Mobile viewport (`375x812`) responsiveness without horizontal overflow.

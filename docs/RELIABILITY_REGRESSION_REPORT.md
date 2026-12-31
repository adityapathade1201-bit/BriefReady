# Phase 10B Reliability & Security Regression Report

## 1. Automated Mocked & Unit Tests

- `tests/unit/phase10b-reliability-hardening.test.ts` (8/8 passed):
  - Missing Redis credentials in `VERCEL_ENV === "production"` -> `503 DISTRIBUTED_STORE_UNAVAILABLE`
  - Malformed Redis `EVAL` / command error in production -> `503 DISTRIBUTED_STORE_UNAVAILABLE`
  - Negative `RATE_LIMIT_CLIENT_PER_MIN` rejected safely
  - Atomic Redis `EVAL` lease acquisition and idempotent `ZREM` release
  - Invalid/empty/malformed requests (`400`) do not consume AI quota
  - Shared overall deadline across extraction and semantic verification stages
  - All 5 intro-call discovery vs. software scheduling feature cases
  - XML-like delimiter escaping (`</client_request>`, `</client_answer>`)
- All 16 Vitest files (`75/75` tests) and 6 Playwright E2E specs passed.

## 2. Live vs. Mocked Distinction

- **Mocked**: All Redis `EVAL` / `ZREM` / `503` tests in `tests/unit/phase10b-reliability-hardening.test.ts` and `tests/unit/phase8-security-reliability.test.ts` use controlled `fetch` mocks because `.env.local` does not store plaintext Upstash Production Secrets.
- **Live**: 2 paced live Gemini smoke tests (`gemini-3.5-flash-lite`) verified the discovery vs. software scheduling fix against the real Gemini API.

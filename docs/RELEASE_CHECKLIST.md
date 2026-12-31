# Phase 10 Production Release Checklist

| Item | Status | Notes |
|---|---|---|
| `UPSTASH_REDIS_REST_URL` & `TOKEN` in Vercel Production | PASS | Verified via `vercel env ls` and live Production `200`/`429` behavior (`fail-closed` did not trigger `503`). |
| Local `.env.local` plaintext Upstash Redis test | NOT TESTED | Upstash credentials are stored as Vercel Production Secrets (not pulled in plaintext to `.env.local`); live Redis enforcement was verified in Production instead. |
| `GEMINI_API_KEY` removed from Vercel Preview | PASS | Removed from `Preview`; retained in `Production` only. |
| Streaming body-size ceiling without `Content-Length` | PASS | `readJsonBodyWithLimit` in `src/lib/security/request-body.ts`. |
| Secret & local-path audit across tracked files | PASS | Zero exposed keys or local `C:\Users` / `C:\Projects` paths. |
| `npm run lint`, `typecheck`, `test`, `build`, `test:e2e`, `audit` | PASS | 60/60 unit tests, 6/6 E2E tests, 0 vulnerabilities. |
| Public deployment on `https://briefready-two-roan.vercel.app` | PASS | Live, unauthenticated, `dpl_6x8HeNawKmToQoigtbq57YC3cFc6`. |
| 12 production screenshots + 2-page A4 PDF verified | PASS | Stored in `docs/release-evidence/`. |

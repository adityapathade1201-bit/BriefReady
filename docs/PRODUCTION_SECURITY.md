# BriefReady Production Security & API Safety

## Secret Hygiene

- `GEMINI_API_KEY` is read strictly on the server via `src/config/env.ts` (`assertServerOnly()`).
- Zero `NEXT_PUBLIC_` secrets exist in the codebase.
- `.env.local` is ignored by `.gitignore` and has never been committed to Git history.
- Error responses from `/api/analyze` and `/api/clarify` normalize provider errors and never return raw stack traces, environment variables, or API keys.

## Implemented API Protections

- **Input Validation:** Strict JSON body parsing, non-empty checks, `MAX_INPUT_CHARACTERS` (`10000` for `/api/analyze`), and `MAX_CLARIFICATION_ANSWER_CHARACTERS` (`2000` for `/api/clarify`).
- **Bounded Timeouts & Retries:** `AbortController` timeouts (`AI_REQUEST_TIMEOUT_MS=30000`), `maxDuration = 30` route segment config, `maxOutputTokens = 4096` (extraction/verification) / `2048` (clarification), and max 2 attempts (no unbounded nested retries).
- **Duplicate-Submission Protection:** Client UI disables submission while requests are in flight.
- **Prompt Injection Isolation:** Untrusted client text is wrapped in `<client_request>` / `<client_answer>` delimiters.
- **Privacy:** Client requests and clarification answers are not persisted to disk, browser storage, or a database, and are not logged by default.

## Quota & Rate-Limiting Protections (Phase 6)

- **Distributed Option (`src/lib/security/rate-guard.ts`):** When `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are configured, `checkDistributedQuota` executes atomic `INCRBY` + `EXPIRE` counters per SHA-256-hashed trusted client IP (`RATE_LIMIT_CLIENT_PER_MIN`, default `12`), globally per minute (`RATE_LIMIT_GLOBAL_PER_MIN`, default `60`), and globally per day (`RATE_LIMIT_GLOBAL_PER_DAY`, default `500`), accounting for provider-call cost (`2` for `/api/analyze`, `1` for `/api/clarify`).
- **HTTP & Header Hardening:** `next.config.ts` sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and `X-DNS-Prefetch-Control: off`. Both AI routes enforce `Content-Type: application/json` (`415`) and pre-parse `Content-Length` (`413`).
- **Concurrency Guard:** `acquireConcurrencySlot()` caps simultaneous in-flight AI calls (`MAX_CONCURRENT_AI_REQUESTS`, default `5`).
- **Graceful Fallback & Limitation:** When Upstash Redis env vars are absent or unreachable, the limiter falls back to instance-local memory. Without external Redis credentials configured on Vercel, rate limiting is instance-local and is **not** durable across concurrent serverless instances. Never claim the public API is abuse-proof.

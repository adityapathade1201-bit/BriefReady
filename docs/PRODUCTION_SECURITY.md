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

## Known Production Limitations (Phase 6 Roadmap)

- **Instance-Local Rate Limiting:** `src/lib/security/rate-guard.ts` stores sliding-window timestamps in process memory (`20` requests/min per IP key). On serverless platforms like Vercel, each cold-start/instance has separate memory, so this does **not** provide distributed rate limiting across concurrent instances.
- **Phase 6 Improvements:** Add distributed rate limiting (e.g., Upstash Redis or Vercel WAF rate-limit rules) and provider-level spending/quota alerts.

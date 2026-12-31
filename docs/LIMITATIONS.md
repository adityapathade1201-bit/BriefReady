# Known Limitations & Release-Gate Status (Phase 9)

## 1. Infrastructure & Distributed Rate-Limiting Limitations

- **Upstash Redis Credentials**: `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are configured in Vercel Production Secrets and verified live on `https://briefready-two-roan.vercel.app` (`200 OK` / `429 RATE_LIMITED`), while local `.env.local` does not store plaintext Upstash secrets (mocked Redis tests cover `EVAL`/`ZREM` and `503` fail-closed paths locally).
- **Production Fail-Closed Behavior**: `src/lib/security/rate-guard.ts` fails closed (`503` `DISTRIBUTED_STORE_UNAVAILABLE`) in `VERCEL_ENV === "production"` or `REQUIRE_DISTRIBUTED_RATE_LIMIT === "true"` when Redis credentials are missing, unreachable, or return malformed replies.
- **Single-Instance Local Development Fallback**: Without Upstash credentials, rate limiting runs in-memory per serverless/dev instance and does not provide distributed protection across multiple Vercel instances.

## 2. Evaluation & AI Limitations

- **Synthetic Dataset & Team-Authored Ground Truth**: All 50 evaluation cases and ground-truth annotations were authored by the engineering team. Independent external human/expert annotation has not been performed.
- **Free-Tier Quota Sensitivity**: During the 20-case held-out run with 3s pacing, 1 BriefReady case (`held-11`) hit a transient Gemini rate-limit error (`429`). Under heavy concurrent public traffic on a free-tier Gemini key, users may encounter `429` retryable errors.
- **Residual Unsupported Confirmations**: While BriefReady reduced unsupported confirmations from 8 (baseline) to 3 on the held-out set, two-pass LLM verification is a risk-reduction mechanism, not a mathematical guarantee of 100% semantic accuracy.
- **Duplicate Question Rate (1.8%)**: Semantic overlap between differently phrased non-generic questions (2 out of 114 questions on the held-out set) can still occur when they map to distinct requirement IDs.
- **Semantic Matching in Automated Metrics**: `evaluation/scripts/calculate-metrics.ts` uses token/concept overlap heuristics to align predicted requirement titles with ground truth; exact counts can vary slightly under strict human paraphrasing judgment.

## 3. Product Scope Boundaries

- **No Database or User Accounts**: Working brief state and version history remain browser-session-scoped (`localStorage`/React state) and are not persisted to a server database.
- **Human Review Required**: BriefReady explicitly requires human review and client confirmation before any brief is treated as a binding contract.

# BriefReady Evidence Verification Engine (Phase 2)

## Architecture

Phase 2 implements a two-stage verification gate before any requirement can be promoted to `Confirmed`:

1. **Deterministic Source Verification (`src/lib/evidence/source-checks.ts`):**
   - Ignores any AI-supplied character offsets.
   - Searches `originalRequest.rawText` verbatim for each extracted quotation.
   - Computes exact `startOffset` and `endOffset` on the server and asserts `rawText.slice(startOffset, endOffset) === quotation`.
   - Rejects empty or nonexistent quotations.
   - Detects repeated quotations (`matchCount > 1`) and marks them `RepeatedMatch` without inventing an arbitrary occurrence.

2. **Semantic Verification (`src/lib/ai/verify-semantics.ts` & `src/lib/ai/verification-prompt.ts`):**
   - Server-only batch verification pass using `GeminiProvider` (`@google/genai`).
   - Skips the LLM call (`0ms`) if zero candidates were extracted.
   - Evaluates semantic entailment, negation, conditional/optional phrasing, ambiguity, unsupported assumptions, contradictions, and exclusions.
   - Rejects unknown, duplicate, or missing `candidateId` decisions.
   - Fails safely to `VerificationIncomplete` if the verification pass times out, hits quota, or returns invalid output—never promoting unverified candidates to `Confirmed`.

## Limitations

- A second model pass reduces hallucination and semantic drift risk, but is not a formal mathematical proof of correctness.
- In-memory rate limiting (`src/lib/security/rate-guard.ts`) is instance-local and does not share state across serverless instances.

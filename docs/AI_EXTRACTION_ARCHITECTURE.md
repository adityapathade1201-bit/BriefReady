# BriefReady AI Extraction Architecture (Phase 1)

## Design Principle: Separation of Candidates and Verified Briefs

Raw AI model output is **never** placed directly into the Phase 0 `ExtractedRequirementSchema` (which requires `Confirmed` items to have `Supported` evidence). Instead, Phase 1 uses separate candidate contracts in `src/schemas/extraction.ts` and `src/types/extraction.ts`. All Phase 1 candidates carry `semanticVerificationStatus: "PendingPhase2"`.

## Modules

- `src/lib/ai/provider.ts` — Replaceable `StructuredLlmProvider` interface and normalized `AiProviderError`.
- `src/lib/ai/gemini-provider.ts` — Server-only `GeminiProvider` using `@google/genai` (`GoogleGenAI`), `AbortController` timeouts, `maxOutputTokens` cap (`4096`), and safe error normalization.
- `src/lib/ai/extraction-prompt.ts` — System instruction treating `<client_request>...</client_request>` as untrusted data, preventing prompt injection execution, separating `Ambiguous`/`Optional`/`Conditional`/`Excluded` modalities, and forbidding fabricated quotations.
- `src/lib/ai/extract-requirements.ts` — Orchestrates extraction, strict Zod validation (`RawAiExtractionPayloadSchema.strict()`), bounded retry (`MAX_ATTEMPTS = 2`), and non-sensitive operational metadata (`durationMs`, `model`, `attempts`).
- `src/lib/evidence/source-checks.ts` — Deterministic verbatim substring matching (`Matched`, `RepeatedMatch`, `Unmatched`, `None`) and exact character offset calculation.

## API Contract (`POST /api/analyze`)

**Request:**
```json
{
  "requestText": "Build a restaurant website with online booking..."
}
```

**Success Response (`200 OK`):**
- `ok: true`
- `requestId`: string
- `semanticVerificationPending: true`
- `notice`: `"Extraction complete - evidence verification pending."`
- `originalRequest`: immutable `OriginalProjectRequest`
- `extraction`: `{ projectObjective, candidates, missingDecisions, clarificationQuestions }`
- `metadata`: `{ requestId, provider, model, durationMs, attempts, extractedAt, semanticVerificationPending: true }`

**Error Response (`400` / `413` / `429` / `502` / `503` / `504`):**
- `ok: false`, `requestId`, `error: { code, message, retryable }`
- Never exposes `GEMINI_API_KEY`, stack traces, or raw provider error payloads.

## Security & Privacy

- Client request text is not logged or persisted by default.
- Prompt injection attempts inside `<client_request>` are treated strictly as untrusted data.
- Per-IP sliding-window rate limiting (`src/lib/security/rate-guard.ts`) bounds request volume.

## Remaining Limitations (Addressed in Phase 2)

- Exact quotation matching confirms only that a quote appears verbatim in the input; it does **not** verify semantic entailment between the quote and the candidate's summary/modality.
- Candidates cannot be promoted to `Confirmed` until Phase 2 semantic evidence verification is implemented.

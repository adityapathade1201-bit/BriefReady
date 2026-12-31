# Planned `src/lib/` Modules (Phase 1+)

This directory holds server-side and shared domain modules to be implemented in Phase 1 and later:

- `ai/` — Google Gemini API client wrapper (`@google/genai`) and structured JSON extraction prompts.
- `validation/` — Input sanitization, length checks, and schema validation helpers.
- `evidence/` — Deterministic source-quotation & character-offset verification gate.
- `brief/` — Brief assembly, scope-exclusion separation, and human-edit merge logic.
- `questions/` — Prioritized clarification question generation and ranking (`Blocking`, `Important`, `Refinement`).
- `security/` — Server-side rate/payload guards and secret-hygiene helpers.
- `utils/` — Shared formatting and deterministic ID utilities.

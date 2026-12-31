# BriefReady Client Clarification Workflow (Phase 4)

## Multi-Source Evidence Model

`src/schemas/brief.ts` supports both:
- `original_request` (`OriginalProjectRequest`)
- `clarification_answer` (`ClarificationSourceDocument` in `workingBrief.clarificationSources`)

Every `SourceEvidence` item references its exact `sourceId` and source-local `[startOffset..endOffset]` character offsets. Clarification answer offsets are never applied to `originalRequest.rawText`.

## Targeted Verification (`POST /api/clarify` & `src/lib/ai/verify-clarification.ts`)

1. User enters a client answer for a specific clarification question and explicitly clicks **Verify Answer** (never triggered on keystroke).
2. Server validates `answerText` (non-empty, max `2000` chars) and freezes a `ClarificationSourceDocument`.
3. `verifyClarificationAnswer` sends one bounded Gemini call comparing `<client_answer>` against the unresolved decision, `<original_request>`, and `<existing_confirmed>` context.
4. Deterministic substring & offset matching validates the extracted quotation against `answerText`.
5. Uncertain phrasing (`"We may consider..."`) is kept `Unclear` (`Optional`); contradictory phrasing (`"INR 40,000"` vs confirmed `"INR 25,000"`) sets `hasConflict: true` and `Unclear`.
6. User explicitly chooses **Accept Update** or **Decline**, recalculating `confirmedDeliverables`, `clarificationQuestions`, and `readiness`.

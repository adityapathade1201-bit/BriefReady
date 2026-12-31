# BriefReady Architecture

## Overview

BriefReady is a full-stack Next.js (App Router) TypeScript application that converts unstructured client requests into evidence-verified, structured project briefs.

## Implemented Pipeline (Phases 0–2)

1. **Input Validation & Security:** `POST /api/analyze` enforces rate limiting (`checkRateLimit`), validates JSON and `MAX_INPUT_CHARACTERS`, and freezes an immutable `OriginalProjectRequest`.
2. **Structured Extraction (`src/lib/ai/extract-requirements.ts`):** Calls `GeminiProvider` (`@google/genai`) with `<client_request>` untrusted-data delimiters and strict candidate schema validation.
3. **Deterministic Source Checks (`src/lib/evidence/source-checks.ts`):** Computes exact server-side character offsets, flags `RepeatedMatch`, and rejects fabricated quotations.
4. **Semantic Verification (`src/lib/ai/verify-semantics.ts`):** Runs a bounded batch verification pass checking entailment, negation, conditional/optional modality, ambiguity, and contradictions. Fails safely to `VerificationIncomplete` if verification cannot complete.
5. **Classification & Brief Assembly (`src/lib/brief/classify-requirements.ts`, `assemble-brief.ts`):** Enforces `Confirmed`, `Unclear`, `Missing`, `Exclusion`, and `Unsupported` rules, detects conflicts, deduplicates singleton missing decisions, prioritizes client questions, and validates the final `StructuredProjectBrief` against Phase 0 Zod schemas.

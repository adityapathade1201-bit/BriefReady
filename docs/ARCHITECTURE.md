# BriefReady Architecture

## Overview

BriefReady is a full-stack Next.js (App Router) TypeScript application that converts unstructured client requests into evidence-verified, editable project briefs.

## Implemented Pipeline (Phases 0–4)

1. **Input Validation & Security:** `POST /api/analyze` and `POST /api/clarify` enforce rate limiting (`checkRateLimit`), validate JSON and input limits, and freeze immutable source documents.
2. **Extraction & Verification (`src/lib/ai/`):** `GeminiProvider` (`@google/genai`) runs structured extraction, batch semantic verification, and targeted clarification verification.
3. **Deterministic Source Checks (`src/lib/evidence/source-checks.ts`):** Computes exact server-side source-local `[startOffset..endOffset]` across both `original_request` and `clarification_answer` sources.
4. **Classification & Assembly (`src/lib/brief/`):** Enforces `Confirmed`, `Unclear`, `Missing`, `Exclusion`, and `Unsupported` rules, detects conflicts, deduplicates singleton decisions, and builds `StructuredProjectBrief`.
5. **Interactive Editor & Export (`src/lib/brief/editor-state.ts`, `export-brief.ts`, `src/components/`):** Manages `WorkingBriefState` in session memory with human-edit provenance, client clarification acceptance, clipboard copy with fallback, and `.md`/`.json` export.

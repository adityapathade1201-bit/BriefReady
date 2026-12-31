# BriefReady Architecture

## Overview

BriefReady is a full-stack Next.js (App Router) TypeScript application that converts unstructured client requests into evidence-verified, editable project briefs.

## Implemented Pipeline (Phases 0–6)

1. **Input Validation & Security:** `POST /api/analyze` and `POST /api/clarify` enforce `checkDistributedQuota` (Upstash Redis REST atomic counters when configured, with graceful in-memory fallback) + `acquireConcurrencySlot`, validate JSON and input limits, and freeze immutable source documents.
2. **Extraction & Verification (`src/lib/ai/`):** `GeminiProvider` (`@google/genai`) runs structured extraction, batch semantic verification, and targeted clarification verification.
3. **Deterministic Source Checks (`src/lib/evidence/source-checks.ts`):** Computes exact server-side source-local `[startOffset..endOffset]` across both `original_request` and `clarification_answer` sources.
4. **Classification, Readiness & Assembly (`src/lib/brief/`):** Enforces `Confirmed`, `Unclear`, `Missing`, `Exclusion`, and `Unsupported` rules, detects conflicts, computes deterministic 8-category `ExplainableReadinessAssessment`, and builds `StructuredProjectBrief`.
5. **Interactive Editor, Version History, Print & Export (`src/lib/brief/editor-state.ts`, `export-brief.ts`, `src/lib/demo/scenarios.ts`, `src/components/`):** Manages `WorkingBriefState` and bounded immutable `BriefVersionSnapshot`s in session memory, Before & After comparison, 3 demo scenarios with offline snapshots, `.md`/`.json` export, and A4 Print/Save as PDF preview.

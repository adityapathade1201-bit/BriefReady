# BriefReady Architecture

## Overview

BriefReady is a full-stack Next.js (App Router) TypeScript application designed to turn unstructured client requests into verified, editable project briefs.

## Implemented vs. Planned

| Component | Phase 0 (Implemented) | Phase 1+ (Planned) |
| --- | --- | --- |
| App Router & UI Shell | Landing (`/`), Workspace (`/workspace`), `SiteHeader`, `StatusBadge`, `WorkspaceShell` | Interactive requirement editor, evidence highlighter, exportable brief |
| API Routes | `GET /api/health` | `POST /api/analyze` (Gemini extraction + evidence gate) |
| Data Contracts | Strict Zod schemas & TypeScript types in `src/schemas/brief.ts` and `src/types/brief.ts` | Consumed by API routes, evidence verifier, and client editor |
| Config | `src/config/env.ts` (`getPublicAppConfig`, `getAiServerConfig`) | Invoked by `POST /api/analyze` |
| AI & Evidence Gate | Directory documented in `src/lib/README.md` | `@google/genai` extraction + deterministic offset/quote verification |

## Planned Data Flow (Phase 1+)

1. **Client Input:** User pastes raw client text in `/workspace`. The original text is captured as an immutable `OriginalProjectRequest`.
2. **Server Validation:** `POST /api/analyze` validates input length against `MAX_INPUT_CHARACTERS` and validates server AI config via `getAiServerConfig()`.
3. **Structured Extraction:** Server calls Google Gemini (`@google/genai`) with structured JSON output matching the extraction contract.
4. **Evidence Verification Gate:** Deterministic server logic verifies every `Confirmed` and `Unclear` quotation against `originalRequest.rawText` using exact substring & character-offset checks. Any unsupported claim is downgraded or rejected—never silently marked `Confirmed`.
5. **Scope Isolation:** Explicit `Exclusion` items are separated from `confirmedDeliverables` so they never appear as positive deliverables.
6. **Human Review:** Users can edit requirements in the workspace; edits set `humanEdited: true` and `origin: "human-edited"` so human changes remain distinguishable from AI-verified items.

## Module Responsibilities

- `src/app/` — App Router pages and API route handlers.
- `src/components/layout/` — Shared navigation and page chrome.
- `src/components/ui/` — Accessible design-system primitives (`StatusBadge`).
- `src/components/workspace/` — Workspace input, empty state, and future brief editor.
- `src/config/` — Server-only environment validation (`env.ts`).
- `src/schemas/` — Zod schemas enforcing all evidence and scope invariants.
- `src/types/` — Inferred TypeScript types from Zod schemas.

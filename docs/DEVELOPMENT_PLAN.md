# BriefReady Development Plan

MeetAndHack Hackathon 2026-2027 (48-hour window, Round 2 Final).

## Phase 0 — Project Foundation & System Architecture (Current)
- Environment audit and Next.js App Router initialization (`briefready`).
- Strict TypeScript + Zod data contracts with evidence-verification invariants.
- Server-side environment configuration (`.env.example`, `src/config/env.ts`).
- Deep-navy & teal design system, landing page, workspace shell, and `GET /api/health`.
- Vitest + Playwright testing foundation and project documentation.

## Phase 1 — AI Requirement Extraction & Evidence Gate (Next)
- Implement `src/lib/ai/` Gemini client (`@google/genai`) with structured JSON output.
- Implement `src/lib/evidence/` deterministic quotation and offset verification.
- Implement `POST /api/analyze` route handler with timeout and error handling.
- Wire `/workspace` to real analysis results with source-quote highlighting.

## Phase 2 — Editable Brief, Clarification Questions & Export
- Inline editing of requirements with `human-edited` provenance tracking.
- Prioritized clarification questions (`Blocking`, `Important`, `Refinement`).
- Confirmed deliverables checklist (strictly excluding `Exclusion` items).
- Markdown/JSON brief export.

## Phase 3 — Evaluation, Polish & Vercel Deployment
- Run evaluation datasets (`evaluation/datasets/`) and record results (`evaluation/results/`).
- Full E2E verification and mobile responsiveness polish.
- Deploy to Vercel with environment variables configured.

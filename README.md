# BriefReady

**Evidence-Based AI Project Brief Builder**
Team **Apex_Legends** — MeetAndHack Hackathon 2026-2027

BriefReady converts vague client project requests into structured, editable project briefs by classifying every requirement as **Confirmed**, **Unclear**, or **Missing**—with deterministic source-evidence verification and semantic checking so unsupported AI assumptions never become confirmed project scope.

> **Current Status: Phase 2 (Evidence Verification & Requirement Intelligence Engine)**
> Phase 2 implements deterministic verbatim offset verification, batch semantic verification (`GeminiProvider`), conflict & duplicate handling, prioritized client questions, readiness summaries, and the verified brief workspace view.

## Tech Stack

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide React
- **Backend:** Next.js server-side API routes (TypeScript)
- **AI:** Google Gemini API via `@google/genai` (server-side only, structured JSON output, default `gemini-3.5-flash-lite`)
- **Validation:** Zod
- **Testing:** Vitest, Testing Library, Playwright
- **Deployment Target:** Vercel

## Local Setup

```bash
npm install
cp .env.example .env.local
# Add GEMINI_API_KEY to .env.local (optional: set GEMINI_MODEL)
npm run dev
```

Open:
- Landing page: `http://localhost:3000`
- Workspace: `http://localhost:3000/workspace`
- Health endpoint: `http://localhost:3000/api/health`
- Analyze & Verify endpoint: `POST http://localhost:3000/api/analyze`

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [AI Extraction Architecture](docs/AI_EXTRACTION_ARCHITECTURE.md)
- [Evidence Verification Engine](docs/EVIDENCE_VERIFICATION_ENGINE.md)
- [Requirement Classification Rules](docs/REQUIREMENT_CLASSIFICATION_RULES.md)
- [Development Plan](docs/DEVELOPMENT_PLAN.md)
- [Team Contributions](docs/CONTRIBUTIONS.md)
- [Testing Guide](docs/TESTING.md)
- [Phase 0 Report](docs/PHASE_0_REPORT.md)
- [Phase 1 Report](docs/PHASE_1_REPORT.md)
- [Phase 2 Report](docs/PHASE_2_REPORT.md)

# BriefReady

**Evidence-Based AI Project Brief Builder**
Team **Apex_Legends** — MeetAndHack Hackathon 2026-2027

BriefReady converts vague client project requests into structured, editable project briefs by classifying every requirement as **Confirmed**, **Unclear**, or **Missing**—with strict source-evidence verification so unsupported AI assumptions never become confirmed project scope.

> **Current Status: Phase 0 (Foundation & System Architecture)**
> Phase 0 establishes the Next.js App Router foundation, strict Zod/TypeScript data contracts, deep-navy/teal design system, health endpoint, and Vitest/Playwright testing setup. AI-powered requirement extraction and evidence verification will be connected in **Phase 1**.

## Tech Stack

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide React
- **Backend:** Next.js server-side API routes (TypeScript)
- **AI (Phase 1+):** Google Gemini API via `@google/genai` (server-side only, structured JSON output)
- **Validation:** Zod
- **Testing:** Vitest, Testing Library, Playwright
- **Deployment Target:** Vercel

## Local Setup

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open:
- Landing page: `http://localhost:3000`
- Workspace: `http://localhost:3000/workspace`
- Health endpoint: `http://localhost:3000/api/health`

Note: Phase 0 runs without a `GEMINI_API_KEY`. Server-side AI configuration is validated only when AI functionality is invoked (Phase 1+).

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Next.js development server |
| `npm run build` | Build production bundle |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run TypeScript type check (`tsc --noEmit`) |
| `npm run test` | Run Vitest unit & component tests |
| `npm run test:e2e` | Run Playwright end-to-end tests |

## Environment Variables

See [`.env.example`](.env.example):
- `GEMINI_API_KEY` — Google Gemini API key (server-only, required in Phase 1+)
- `GEMINI_MODEL` — Gemini model ID (defaults to `gemini-2.5-flash` when unset)
- `MAX_INPUT_CHARACTERS` — Max client request length (default `10000`)
- `AI_REQUEST_TIMEOUT_MS` — Server AI request timeout in ms (default `30000`)

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Development Plan](docs/DEVELOPMENT_PLAN.md)
- [Team Contributions](docs/CONTRIBUTIONS.md)
- [Testing Guide](docs/TESTING.md)
- [Phase 0 Report](docs/PHASE_0_REPORT.md)

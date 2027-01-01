# BriefReady

**Evidence-grounded AI project brief generator that converts vague client requests into verified requirements, actionable clarification questions, and editable project briefs.**

Built by team **Apex_Legends** for the **MeetAndHack Hackathon 2026-2027**.

---

## Problem Statement

Freelancers, software agencies, and small project teams frequently receive unstructured, ambiguous, and incomplete client requests. Standard AI summarizers often invent missing details or silently treat vague wishes ("make it modern", "ASAP") and optional ideas ("we might add a mobile app later") as committed project scope.

## Implemented Solution

BriefReady separates **extraction** from **evidence verification**:

1. **Paste Client Request:** Raw client text is preserved verbatim as an immutable source document.
2. **Structured AI Extraction:** Server-side Gemini (`@google/genai`, `gemini-3.5-flash-lite`) extracts candidate deliverables, constraints, exclusions, ambiguities, and missing decisions.
3. **Deterministic Source & Semantic Verification:** Every extracted claim is checked verbatim on the server for exact `[startOffset..endOffset]` character offsets, then semantically verified against exclusions, conditional language, and contradictions.
4. **Interactive Review & Clarification Loop:** Teams inspect highlighted source evidence, edit requirements with explicit `Human-Edited` provenance, resolve missing decisions via targeted client clarification verification (`POST /api/clarify`), and export clean Markdown or JSON briefs.

## Main Features (`v1.0.1`)

- **Three-Way Classification:** `Confirmed` (green), `Unclear` (amber), and `Missing` (red) with visible text labels.
- **Interactive Source Evidence Inspector:** XSS-safe `<mark>` highlighting across both the immutable original request and client clarification answers.
- **Conflict Detection:** Flags contradictory statements (e.g., conflicting deadlines or budgets) without guessing which is correct.
- **Editable Working Brief:** Inline requirement editing (downgrading edited `Confirmed` items to `Unclear`), manual requirement addition (pending evidence), `Restore Original`, and `Reset to AI Analysis`.
- **Client Clarification Loop:** Per-question answer verification against existing confirmed scope.
- **Copy & Export:** Copy brief, deliverables, or questions (with clipboard fallback), plus UTF-8 `.md` and `.json` downloads and A4 **Print / Save as PDF** preview.
- **Explainable Readiness & Brief Evolution:** Deterministic 8-category readiness dashboard, Before & After comparison view, session version history (`<= 15` immutable snapshots), and 3 interactive demo scenarios with offline snapshots.

## Technology Stack

- **Framework:** Next.js 16 (App Router), React 19, TypeScript
- **Styling:** Tailwind CSS v4, Lucide React
- **AI:** Google Gemini API (`@google/genai`, server-only, `gemini-3.5-flash-lite`)
- **Validation:** Zod
- **Testing:** Vitest, Testing Library, Playwright
- **Runtime:** Node.js `26.x` (declared in `package.json`)

## Local Installation & Setup

```bash
git clone https://github.com/adityapathade1201-bit/BriefReady.git
cd BriefReady
npm ci
cp .env.example .env.local
```

Add your server-only Gemini API key in `.env.local` (and Upstash Redis REST credentials if testing distributed rate limiting locally; otherwise local development uses the in-memory fallback):

```env
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
MAX_INPUT_CHARACTERS=10000
AI_REQUEST_TIMEOUT_MS=30000
# Optional locally, mandatory in Vercel Production:
# UPSTASH_REDIS_REST_URL=
# UPSTASH_REDIS_REST_TOKEN=
```

Start the development server:

```bash
npm run dev
```

Open:
- Landing page: `http://localhost:3000`
- Workspace: `http://localhost:3000/workspace`
- Health endpoint: `http://localhost:3000/api/health`

## Available API Endpoints

- `GET /api/health` — Returns service status and non-secret runtime limits (`maxInputCharacters`, `aiRequestTimeoutMs`, `aiConfigured`).
- `POST /api/analyze` — Validates `{ requestText }`, extracts candidates, runs deterministic + semantic verification, and returns `VerifiedAnalyzeSuccessResponse`.
- `POST /api/clarify` — Validates a client clarification answer against unresolved decisions and existing confirmed scope.

## Testing Commands

```bash
npm run lint       # ESLint
npm run typecheck  # TypeScript (tsc --noEmit)
npm run test       # Vitest unit & mocked integration tests (77 tests)
npm run test:e2e   # Playwright E2E tests (6 tests)
npm run build      # Production Next.js build
```

## Current Limitations

- **Session-Only Workspace:** Client requests, edits, and version history remain in browser-session memory (`localStorage`/React state) with no server database or user accounts.
- **Distributed Upstash Redis Protection:** Production enforces atomic Upstash Redis Lua quotas (`EVAL`) and distributed concurrency leases (`br:rl:leases` ZSET), failing closed (`503 DISTRIBUTED_STORE_UNAVAILABLE`) when Redis is unavailable; local development without Redis uses an in-memory fallback.
- **Free-Tier Gemini Quota Sensitivity:** Under heavy concurrent public traffic on a free-tier Gemini API key, users may encounter retryable `429` rate limits.
- **Human Review Required:** AI semantic verification reduces unsupported assumptions but is not a formal guarantee; teams remain responsible for confirming final scope.

## Roadmap

- **Phases 0–10D (Completed, `v1.0.1`):** Foundation, Gemini extraction, deterministic + semantic verification, interactive review workspace, editable brief, client clarification loop, explainable readiness, version history, A4 PDF/MD/JSON export, atomic Upstash Redis quotas, adversarial repair, scientific evaluation, and live production QA.
- **Future Roadmap:** Server-backed database persistence and authentication, multi-user team collaboration, and independent external expert benchmark review.

## Team Contributions (Apex_Legends)

- **Aditya Pathade:** Team Leader and primary implementation contributor, using AI coding assistance throughout development, verification, and deployment.
- **Jaya Wankhede:** Registered team member (specific contributions recorded only when confirmed by the project owner).
- **Omkar Deshmukh:** Registered team member (specific contributions recorded only when confirmed by the project owner).

## Production URL

- **Live Production App:** https://briefready-two-roan.vercel.app
- **Public GitHub Repository:** https://github.com/adityapathade1201-bit/BriefReady

## Additional Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Design System](docs/DESIGN_SYSTEM.md)
- [UX Workflow](docs/UX_WORKFLOW.md)
- [Brief Editor Architecture](docs/BRIEF_EDITOR_ARCHITECTURE.md)
- [Client Clarification Workflow](docs/CLIENT_CLARIFICATION_WORKFLOW.md)
- [Evidence Verification Engine](docs/EVIDENCE_VERIFICATION_ENGINE.md)
- [Requirement Classification Rules](docs/REQUIREMENT_CLASSIFICATION_RULES.md)
- [Deployment Guide](docs/DEPLOYMENT_GUIDE.md)
- [Production Security](docs/PRODUCTION_SECURITY.md)
- [Testing Guide](docs/TESTING.md)
- [Evaluation Methodology](docs/EVALUATION_METHODOLOGY.md)
- [AI Benchmark Results](docs/AI_BENCHMARK_RESULTS.md)
- [Known Limitations](docs/LIMITATIONS.md)
- [Phase 9 Report](docs/PHASE_9_REPORT.md)
- [Phase 10 Release Report](docs/PHASE_10_REPORT.md)
- [Phase 10A Report](docs/PHASE_10A_REPORT.md)
- [Phase 10B Report](docs/PHASE_10B_REPORT.md)
- [Phase 10C Report](docs/PHASE_10C_REPORT.md)
- [Phase 10D Release Report (`v1.0.1`)](docs/PHASE_10D_REPORT.md)
- [Final Test Report](docs/FINAL_TEST_REPORT.md)
- [Release Checklist](docs/RELEASE_CHECKLIST.md)
- [Judge Demo Guide](docs/JUDGE_DEMO_GUIDE.md)
- [Final Feature Matrix](docs/FINAL_FEATURE_MATRIX.md)
- [Benchmark Audit](docs/BENCHMARK_AUDIT.md)
- [Scientific Evaluation Report (Phase 10C)](docs/SCIENTIFIC_EVALUATION_REPORT.md)
- [Live Redis Verification](docs/LIVE_REDIS_VERIFICATION.md)
- [Release Blocker Register](docs/RELEASE_BLOCKER_REGISTER.md)

## AI Evaluation Summary (Phase 9 Preliminary & Phase 10C Challenge Set)

- **Phase 9 (Preliminary Automated Heuristic Benchmark, 20 cases)**: BriefReady `19/20` completed vs. Baseline `18/20` (2 schema errors); see [Benchmark Audit](docs/BENCHMARK_AUDIT.md) for identified scoring limitations.
- **Phase 10C (Frozen 12-Case Synthetic Challenge Set, `gemini-3.5-flash-lite`, Automated Scoring Pending Owner Review)**:
  - **End-to-End (12 cases)**: BriefReady **12/12** (`Verified`), Recall **81.0%** (`34/42`), F1 **81.9%**, Conflict Detection **1/1**, Offset Integrity **100.0%** (`49/49`) vs. Baseline **10/12** (`2` errors: `p10c-07` schema crash, `p10c-08` `503`), Recall **69.0%** (`29/42`), F1 **76.3%**, Conflict Detection **0/1**.
  - **Common Completed (10 cases)**: Both systems scored **85.3%** Precision/Recall/F1 (`29/34`) under automated title matching; anonymized claim-review records are in `evaluation/results/phase10c/claim-review.csv`.

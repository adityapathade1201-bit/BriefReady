# BriefReady

**Evidence-Based AI Project Brief Builder**
Team **Apex_Legends** — MeetAndHack Hackathon 2026-2027

BriefReady converts vague client project requests into structured, editable project briefs by classifying every requirement as **Confirmed**, **Unclear**, or **Missing**—with deterministic source-evidence verification, semantic checking, and an interactive Source Evidence Inspector.

> **Current Status: Phase 3 (Premium Frontend & Interactive Review Workspace)**
> Phase 3 delivers the redesigned landing page, modular review workspace, interactive Source Evidence Inspector with exact offset highlighting, requirement filtering, conflict inspection, read-only Project Brief Preview, and prioritized clarification questions. Interactive brief editing and export will be added in **Phase 4**.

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
- [UI/UX Architecture](docs/UI_UX_ARCHITECTURE.md)
- [AI Extraction Architecture](docs/AI_EXTRACTION_ARCHITECTURE.md)
- [Evidence Verification Engine](docs/EVIDENCE_VERIFICATION_ENGINE.md)
- [Requirement Classification Rules](docs/REQUIREMENT_CLASSIFICATION_RULES.md)
- [Development Plan](docs/DEVELOPMENT_PLAN.md)
- [Team Contributions](docs/CONTRIBUTIONS.md)
- [Testing Guide](docs/TESTING.md)
- [Phase 0 Report](docs/PHASE_0_REPORT.md)
- [Phase 1 Report](docs/PHASE_1_REPORT.md)
- [Phase 2 Report](docs/PHASE_2_REPORT.md)
- [Phase 3 Report](docs/PHASE_3_REPORT.md)

# BriefReady

**Evidence-Based AI Project Brief Builder**
Team **Apex_Legends** — MeetAndHack Hackathon 2026-2027

BriefReady converts vague client project requests into structured, editable project briefs by classifying every requirement as **Confirmed**, **Unclear**, or **Missing**—with deterministic source-evidence verification, semantic checking, an interactive Source Evidence Inspector, a targeted Client Clarification Loop, and Markdown/JSON export.

> **Current Status: Phase 4 (Interactive Brief Editor, Client Clarification, and Export)**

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
- Analyze endpoint: `POST http://localhost:3000/api/analyze`
- Clarify endpoint: `POST http://localhost:3000/api/clarify`

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [UI/UX Architecture](docs/UI_UX_ARCHITECTURE.md)
- [Brief Editor Architecture](docs/BRIEF_EDITOR_ARCHITECTURE.md)
- [Client Clarification Workflow](docs/CLIENT_CLARIFICATION_WORKFLOW.md)
- [AI Extraction Architecture](docs/AI_EXTRACTION_ARCHITECTURE.md)
- [Evidence Verification Engine](docs/EVIDENCE_VERIFICATION_ENGINE.md)
- [Requirement Classification Rules](docs/REQUIREMENT_CLASSIFICATION_RULES.md)
- [Development Plan](docs/DEVELOPMENT_PLAN.md)
- [Team Contributions](docs/CONTRIBUTIONS.md)
- [Testing Guide](docs/TESTING.md)
- [Phase 0–4 Reports](docs/PHASE_4_REPORT.md)

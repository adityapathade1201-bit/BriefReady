# BriefReady UX Workflow (Phase 7)

## Landing Page (`src/app/page.tsx`)

- **Navigation:** `How it works`, `Features`, `Try a demo`, `Overview`, and `Open Workspace` (all functional, no fake account/pricing links).
- **Hero:** `"Turn vague requests into clear, actionable project briefs."` with `Create a brief` CTA, `Explore a demo` CTA, and a clearly labeled precomputed demo preview card.
- **Demo Scenarios:** Direct deep-links to `/workspace?scenario=<id>` (load for live analysis without calling Gemini) and `/workspace?scenario=<id>&mode=demo` (open precomputed offline demo).

## Three-Column Evidence-First Workspace (`src/components/workspace/WorkspaceShell.tsx`)

- **Desktop (`lg`+):**
  - **Left Column (`25%` / `3 cols`):** Immutable Client Request, accepted Client Clarification Answers, `<mark>` evidence highlighting, and `New / Edit Request` toggle.
  - **Center Column (`42%` / `5 cols`):** Requirement Review & Editor with keyword search, status filters (`All`, `Confirmed`, `Unclear`, `Missing`, `Exclusions`), inline Edit/Save/Cancel/Restore, and Add/Remove manual items.
  - **Right Column (`33%` / `4 cols`):** Conflict Inspector & Client Clarification Loop (`Blocking`, `Important`, `Refinement`, `Verify Answer`, `Accept Update` / `Decline`).
- **Workspace Tabs:** `Review & Evidence`, `Editable Brief`, `Readiness Breakdown` (SVG circular gauge + 8-category breakdown), `Before & After`, and `Version History`.
- **Mobile & Tablet (`320px`–`1023px`):** Clean single-column vertical flow with accessible tabs and zero horizontal overflow.

# BriefReady Print / Save as PDF & Export (Phase 6)

Implemented in `src/components/brief/PrintableBriefModal.tsx`, `src/app/globals.css` (`@media print`), and `src/lib/brief/export-brief.ts`.

## Print / Save as PDF

- Clicking **Print / Save as PDF** opens an A4-formatted preview modal containing BriefReady branding, Project Title, Overview, Readiness Assessment, Conflict Warnings, Confirmed Deliverables, Confirmed Requirements with source quotations, Exclusions, Unclear/Missing Decisions, Clarification Questions, Generation Date, and Human Review Disclaimer.
- Uses `window.print()` with `@media print` rules (`@page { size: A4; margin: 14mm; }`) hiding `.no-print` navigation/workspace chrome. It does not claim automatic server-side PDF file generation.

## Markdown & JSON Exports

- Preserved from Phase 4: **Copy Brief**, **Copy Deliverables**, **Copy Questions** (with manual-copy fallback), **Download `.md`**, and **Download `.json`**.

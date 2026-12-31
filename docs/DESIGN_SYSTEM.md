# BriefReady Design System (Phase 7)

## Color Tokens (`src/app/globals.css`)

- **Primary Dark Navy (`--navy-900`):** `#0B192C` (Header, Readiness Dashboard, primary headings)
- **Primary Teal (`--teal-600` / `--teal-700`):** `#0D897B` / `#0A6E62` (Primary CTAs, `<mark>` evidence highlights, active focus rings)
- **Main Background (`--background`):** `#F7F8F6` (Warm off-white workspace canvas)
- **Card Surface (`--surface`):** `#FFFFFF` with `#E2E6E0` (`--border`) thin neutral borders
- **Status Semantics (with visible text labels + Lucide icons):**
  - `Confirmed`: Emerald (`border-emerald-300 bg-emerald-50 text-emerald-900`)
  - `Unclear`: Amber (`border-amber-300 bg-amber-50 text-amber-900`)
  - `Missing`: Red (`border-red-300 bg-red-50 text-red-900`)
  - `Exclusion`: Neutral Slate (`border-slate-400 bg-slate-200 text-slate-900`)
  - `Human-Edited` / `Human-Added`: Indigo (`border-indigo-300 bg-indigo-50 text-indigo-900`)

## Accessibility & Motion

- Visible `:focus-visible` `2px` `#0D897B` outline on all interactive controls.
- `@media (prefers-reduced-motion: reduce)` disables non-essential animations and transitions.
- `@media print` formats A4 (`14mm` margin) and hides `.no-print` navigation/workspace chrome.

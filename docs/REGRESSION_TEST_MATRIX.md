# Phase 10A — Regression Test Matrix

| Scenario | Test File | Coverage |
|---|---|---|
| Distinct milestone deadlines (Phase 1 vs Final Launch) | `tests/unit/phase10a-logic-repair.test.ts` | Unit / deterministic |
| Incompatible final launch dates conflict | `tests/unit/phase10a-logic-repair.test.ts` | Unit / deterministic |
| Distinct budget scopes (Development vs Marketing) | `tests/unit/phase10a-logic-repair.test.ts` | Unit / deterministic |
| Repeated identical budget values (no false conflict) | `tests/unit/phase10a-logic-repair.test.ts` | Unit / deterministic |
| Invalid `evidenceQuotation` & conflicting modality rejection | `tests/unit/phase10a-logic-repair.test.ts` | Unit / deterministic |
| Unlinked raw question association (no `unresolved[0].id` fallback) | `tests/unit/phase10a-logic-repair.test.ts` | Unit / deterministic |
| Irrelevant clarification answer blocked & immutable sources | `tests/unit/phase10a-logic-repair.test.ts` | Unit / deterministic |
| Version restoration (`v1` restores `clarificationAnswers` & readiness) | `tests/unit/phase10a-logic-repair.test.ts` | Unit / deterministic |
| Dynamic summary count updates on requirement edit | `tests/unit/phase10a-logic-repair.test.ts` | Unit / deterministic |
| All prior Phase 0–9 unit & integration suites | `tests/unit/*.test.ts(x)` | 15 test files |
| Full browser E2E flows | `tests/e2e/foundation.spec.ts` | 6 Playwright specs |
| Live Gemini regression (`held-08`, `held-13`, modifier decomposition) | Paced live `analyzeAndVerifyRequest` | Reclassified as regression checks (not untouched held-out) |

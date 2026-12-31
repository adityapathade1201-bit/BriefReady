# BriefReady Evaluation Methodology

## 1. Purpose and Scope

Phase 9 evaluates whether BriefReady's two-pass architecture (structured extraction + deterministic source-quotation verification + semantic verification gate + deterministic assembly) measurably reduces unsupported confirmations, quotation hallucinations, and exclusion leakage compared to a comparable single-prompt LLM baseline using the exact same model (`gemini-3.5-flash-lite`).

## 2. Dataset Design

- **Total Cases**: 50 synthetic project requests authored specifically for BriefReady evaluation (no private client data).
  - **Development Split** (`evaluation/datasets/development.json`): 30 cases used for pilot validation (`dev-01` through `dev-03`).
  - **Held-Out Evaluation Split** (`evaluation/datasets/heldout.json`): 20 cases (`held-01` through `held-20`) frozen prior to live evaluation.
- **Domains Covered (10)**: Restaurant website, E-commerce application, Educational platform, College event management, Healthcare appointment scheduling, Portfolio website, Inventory management, CRM application, Internal dashboards, Customer support portal.
- **Edge Cases Covered (20)**: Clear requirements, extremely vague requests, missing budget, missing timeline, subjective design expectations, conditional requests, optional features, explicit exclusions, contradictory requirements, multiple budget values, multiple independent milestone deadlines, unclear ownership/responsibilities, prompt-injection-like instructions, repeated quotations, long client requests, informal client messages, Unicode and currency symbols (`₹`, `€`, `£`, `¥`), mixed requirements and assumptions, no actionable project information, and scope changes.

## 3. Ground-Truth Annotation & Rubric

- Ground-truth annotations (`expectedConfirmed`, `expectedUnclear`, `expectedMissing`, `expectedExclusions`, `expectedConflicts`, `expectedQuotations`, `expectedClarificationDecisions`) were authored in `evaluation/datasets/*.json` **before** running live model evaluations, following `evaluation/rubrics/annotation-guide.md`.
- **Limitation**: Annotations were authored synthetically by the engineering team; independent external expert review has not been conducted and is not claimed.

## 4. Baseline vs. BriefReady Setup

- **Model**: `gemini-3.5-flash-lite` for both systems.
- **Single-Prompt Baseline** (`evaluation/scripts/run-baseline.ts`): Sends one structured prompt asking Gemini to classify `confirmed`, `unclear`, `missing`, `exclusions`, `conflicts`, and `clarificationQuestions` with supporting quotations, validated only by a permissive Zod schema — without BriefReady's deterministic substring/offset verification or second-pass semantic verification gate. This is a single-prompt comparison baseline, not a claim about all external AI products.
- **BriefReady Pipeline** (`evaluation/scripts/run-briefready.ts`): Runs the actual `analyzeAndVerifyRequest` pipeline (`extractRequirementCandidates` -> `verifyCandidateQuotations` -> `verifyCandidatesSemantically` -> `classifyRequirements` -> `assembleVerifiedBrief`).

## 5. Metrics Definitions

- **Confirmed Precision**: `Correctly Confirmed / Total Predicted Confirmed` (reported as `undefined` when denominator is 0).
- **Confirmed Recall**: `Correctly Confirmed / Total Expected Confirmed`.
- **Unsupported Confirmations**: Predicted `Confirmed` items not semantically supported by `expectedConfirmed`.
- **Exact Quotation Validity**: Fraction of non-empty predicted quotations (`Confirmed` + `Unclear`) that appear verbatim in `requestText`.
- **Exclusion Leakage**: Predicted `Confirmed` positive items that match an `expectedExclusions` item.
- **Duplicate Question Rate**: Fraction of clarification questions within a case targeting the same normalized decision bucket.
- **Latency & Provider Calls**: Mean, median, and p95 wall-clock latency (ms) and total Gemini API calls.

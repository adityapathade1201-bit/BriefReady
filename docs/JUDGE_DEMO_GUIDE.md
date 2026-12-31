# BriefReady — 2–3 Minute Judge Demonstration Guide

**Live Production URL**: https://briefready-two-roan.vercel.app  
**Offline Contingency**: In `/workspace`, select any scenario under **Demo Scenarios** and click **View Offline Demo** (runs locally with zero Gemini API calls, clearly labeled `Precomputed Demo Snapshot`).

## 8-Step Live Demo Script (~2.5 minutes)

1. **State the Problem (15s)**: Freelancers and agencies lose scope and margin when vague client messages (*"make it modern and affordable, ready soon"*) get turned into unverified assumptions.
2. **Paste a Synthetic Client Request (15s)**: Open `/workspace` and paste:
   > `Build a restaurant website with online booking, menu display and contact details. Make it modern and affordable. We need it soon. Do not include online payments.`
3. **Run AI Analysis (20s)**: Click **Analyze & Verify Request**. Explain that BriefReady runs a two-pass pipeline: structured extraction followed by deterministic quotation/offset checks and a second-pass semantic verification gate (`gemini-3.5-flash-lite`).
4. **Inspect Exact Source Evidence (20s)**: Click a **Confirmed** requirement (e.g., *Restaurant website deliverable*) to highlight `"restaurant website"` with exact character offsets (`[offsets 8..26]`) in the immutable original request. Show that `"Do not include online payments"` is isolated under **Exclusions**, never positive deliverables.
5. **Highlight Missing & Unclear Decisions (15s)**: Point to **Unclear** (*modern*, *affordable*, *soon*) and **Missing** (*Hosting and domain ownership*), plus the **Readiness Breakdown** (`29%`).
6. **Answer a Clarification Question (30s)**: In **Client Clarification Loop**, answer the budget question with `"Our approved budget is INR 25,000."`, click **Verify Answer**, and click **Accept Update**.
7. **Show Readiness & Version History Update (20s)**: Point out that Readiness updates deterministically (`29% -> 43%`), Confirmed increases (`4 -> 5`), and **Version History** records a new revision `(2)` while preserving the immutable original request.
8. **Export the Brief (15s)**: Click **Export / Print** to preview the client-ready A4 PDF (with source quotations, unresolved decisions marked *To be confirmed*, and human-review disclaimer), or download Markdown/JSON.

## Benchmark Talking Points

- On 17 paired held-out cases (`gemini-3.5-flash-lite`), BriefReady improved **Confirmed Precision** from **89.1% to 95.0%**, reduced **Unsupported Confirmations** from **7 to 3**, and eliminated **Exclusion Leakage** (`0` vs `1`), at a measured latency trade-off of `+1.87s` mean (`4,912 ms` vs `3,039 ms`) for two-pass verification.
- On the full 20-case held-out split, the single-prompt baseline crashed on both conflict cases (`18/20`), whereas BriefReady completed `19/20` (1 transient rate-limit error) and caught `2/2` conflict cases.

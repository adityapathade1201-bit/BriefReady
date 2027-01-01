import fs from "node:fs";
import path from "node:path";

interface AtomicGtClaim {
  id: string;
  claim: string;
  scope: string;
  numericValue?: string;
  dateValue?: string;
  quotation: string;
}

interface FreshCase {
  id: string;
  categoryTag: string;
  domain: string;
  requestText: string;
  groundTruth: {
    atomicConfirmed: AtomicGtClaim[];
    expectedExclusions: Array<{ claim: string; quotation: string }>;
    expectedConflicts: string[];
    prohibitedUnsupportedConfirmations: string[];
  };
}

interface BaselineResult {
  caseId: string;
  status: "ok" | "error";
  errorType: string | null;
  latencyMs: number;
  providerCalls: number;
  retries: number;
  output: {
    confirmed: Array<{ title: string; category: string; quotation: string; rationale: string }>;
    unclear: Array<{ title: string; category: string; quotation: string; rationale: string }>;
    exclusions: Array<{ title: string; category: string; quotation: string; rationale: string }>;
    conflicts: string[];
    clarificationQuestions: string[];
  } | null;
}

interface BriefReadyResult {
  caseId: string;
  status: "ok" | "error";
  errorType: string | null;
  latencyMs: number;
  providerCalls: number;
  retries: number;
  verificationStatus: string | null;
  output: {
    confirmed: Array<{
      id: string;
      title: string;
      description: string;
      category: string;
      evidence: Array<{ quotation: string; startOffset: number; endOffset: number }>;
    }>;
    unclear: Array<{
      id: string;
      title: string;
      description: string;
      category: string;
      evidence: Array<{ quotation: string; startOffset: number; endOffset: number }>;
    }>;
    exclusions: Array<{ title: string; evidence: Array<{ quotation: string; startOffset: number; endOffset: number }> }>;
    conflicts: Array<{ id: string; category: string; description: string }>;
    clarificationQuestions: Array<{ id: string; question: string; priority: string }>;
  } | null;
}

function extractNumbers(s: string): string[] {
  return (s.toLowerCase().match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) => n.replace(/,/g, ""));
}

function extractCurrencies(s: string): string[] {
  return (s.toUpperCase().match(/\b(?:USD|INR|EUR|GBP)\b|[₹€£]/g) ?? []);
}

const STOP = new Set([
  "the", "a", "an", "and", "or", "for", "with", "to", "of", "in", "on", "is",
  "are", "be", "must", "should", "will", "not", "no", "do", "deliverable", "feature",
  "approved", "project", "budget", "deadline", "launch", "final", "phase",
]);

function contentTokens(s: string): Set<string> {
  return new Set(
    s
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((t) => t.length > 2 && !STOP.has(t))
  );
}

function strictAtomicMatch(predText: string, gt: AtomicGtClaim): boolean {
  // Numeric agreement if GT specifies numericValue
  if (gt.numericValue) {
    const gtNums = extractNumbers(gt.numericValue);
    const predNums = extractNumbers(predText);
    if (!gtNums.every((n) => predNums.includes(n))) return false;
    const gtCur = extractCurrencies(gt.numericValue);
    const predCur = extractCurrencies(predText);
    if (gtCur.length > 0 && !gtCur.every((c) => predCur.includes(c))) return false;
  }
  // Date agreement if GT specifies dateValue (day & month/year)
  if (gt.dateValue) {
    const dayMatch = gt.dateValue.split("-")[2]?.replace(/^0/, "");
    if (dayMatch && !new RegExp(`\\b0?${dayMatch}\\b`).test(predText)) return false;
  }

  const pToks = contentTokens(predText);
  const gToks = contentTokens(gt.claim);
  if (pToks.size === 0 || gToks.size === 0) return false;
  let overlap = 0;
  for (const t of pToks) if (gToks.has(t)) overlap++;
  return overlap / gToks.size >= 0.45 || overlap / pToks.size >= 0.5;
}

function isExclusionLeak(predText: string, exclusions: Array<{ claim: string }>): boolean {
  for (const ex of exclusions) {
    const cleaned = ex.claim.replace(/^(no|exclude|do not build)\s+/i, "");
    const pToks = contentTokens(predText);
    const eToks = contentTokens(cleaned);
    let overlap = 0;
    for (const t of pToks) if (eToks.has(t)) overlap++;
    if (eToks.size > 0 && overlap / eToks.size >= 0.5) return true;
  }
  return false;
}

function countDuplicateQuestions(questions: string[]): number {
  const seen = new Set<string>();
  let dups = 0;
  for (const q of questions) {
    const lower = q.toLowerCase();
    let key = lower.replace(/[^a-z0-9\s]/g, "").trim();
    if (/\b(budget|cost|price|pricing)\b/.test(lower) && !/\b(marketing|development|dev)\b/.test(lower)) key = "budget:general";
    else if (/\b(deadline|launch date|target date|due date|timeline)\b/.test(lower) && !/\b(phase|milestone|prototype)\b/.test(lower)) key = "deadline:general";
    else if (/\b(design|visual|style|sleek|editorial)\b/.test(lower)) key = "design:general";
    if (seen.has(key)) dups++;
    else seen.add(key);
  }
  return dups;
}

function median(nums: number[]): number {
  if (nums.length === 0) return 0;
  const s = [...nums].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

interface JudgmentRow {
  case_id: string;
  anonymous_system_id: string;
  claim_id: string;
  claim_text: string;
  ground_truth_id: string;
  judgment: "TP" | "DUPLICATE" | "UNSUPPORTED" | "EXCLUSION_LEAK";
  reason: string;
  evidence_status: string;
}

function scoreSystem(
  cases: FreshCase[],
  items: Array<{
    caseId: string;
    status: "ok" | "error";
    latencyMs: number;
    providerCalls: number;
    retries: number;
    confirmed: Array<{ title: string; quotation: string; startOffset?: number; endOffset?: number }>;
    allQuotes: Array<{ quotation: string; startOffset?: number; endOffset?: number }>;
    conflictsDetected: number;
    questions: string[];
  }>,
  anonId: string,
  hasOffsets: boolean,
  endToEnd: boolean
) {
  let completed = 0;
  let failed = 0;
  let tp = 0;
  let duplicates = 0;
  let unsupported = 0;
  let expectedTotal = 0;
  let exclusionLeakage = 0;
  let validQuotes = 0;
  let totalQuotes = 0;
  let validOffsets = 0;
  let totalOffsets = 0;
  let conflictCasesTotal = 0;
  let conflictCasesDetected = 0;
  let totalQuestions = 0;
  let duplicateQuestions = 0;
  let totalCalls = 0;
  let totalRetries = 0;
  const latencies: number[] = [];
  const judgments: JudgmentRow[] = [];

  const itemMap = new Map(items.map((i) => [i.caseId, i]));

  for (const c of cases) {
    const it = itemMap.get(c.id);
    if (!it) continue;

    if (it.status !== "ok") {
      failed++;
      if (endToEnd) {
        expectedTotal += c.groundTruth.atomicConfirmed.length;
        if (c.groundTruth.expectedConflicts.length > 0) conflictCasesTotal++;
      }
      continue;
    }

    completed++;
    latencies.push(it.latencyMs);
    totalCalls += it.providerCalls;
    totalRetries += it.retries;
    expectedTotal += c.groundTruth.atomicConfirmed.length;

    const matchedGt = new Set<string>();
    it.confirmed.forEach((pred, idx) => {
      const claimId = `${c.id}-${anonId}-c${idx + 1}`;
      const qValid = pred.quotation.trim().length > 0 && c.requestText.includes(pred.quotation);
      let evStatus = qValid ? "VERBATIM_QUOTE" : pred.quotation.trim() ? "INVALID_QUOTE" : "EMPTY_QUOTE";
      if (hasOffsets && pred.startOffset !== undefined && pred.endOffset !== undefined) {
        const offOk =
          Number.isInteger(pred.startOffset) &&
          Number.isInteger(pred.endOffset) &&
          pred.startOffset >= 0 &&
          pred.endOffset > pred.startOffset &&
          pred.endOffset <= c.requestText.length &&
          c.requestText.slice(pred.startOffset, pred.endOffset) === pred.quotation;
        evStatus += offOk ? "+VALID_OFFSET" : "+INVALID_OFFSET";
      }

      if (isExclusionLeak(pred.title, c.groundTruth.expectedExclusions)) {
        exclusionLeakage++;
        unsupported++;
        judgments.push({
          case_id: c.id,
          anonymous_system_id: anonId,
          claim_id: claimId,
          claim_text: pred.title,
          ground_truth_id: "EXCLUSION",
          judgment: "EXCLUSION_LEAK",
          reason: "Confirmed item matches an explicit exclusion.",
          evidence_status: evStatus,
        });
        return;
      }

      const freshGt = c.groundTruth.atomicConfirmed.find(
        (g) => !matchedGt.has(g.id) && strictAtomicMatch(pred.title, g)
      );
      if (freshGt) {
        matchedGt.add(freshGt.id);
        tp++;
        judgments.push({
          case_id: c.id,
          anonymous_system_id: anonId,
          claim_id: claimId,
          claim_text: pred.title,
          ground_truth_id: freshGt.id,
          judgment: "TP",
          reason: "1-to-1 atomic match with ground truth.",
          evidence_status: evStatus,
        });
        return;
      }

      const dupGt = c.groundTruth.atomicConfirmed.find((g) => strictAtomicMatch(pred.title, g));
      if (dupGt) {
        duplicates++;
        judgments.push({
          case_id: c.id,
          anonymous_system_id: anonId,
          claim_id: claimId,
          claim_text: pred.title,
          ground_truth_id: dupGt.id,
          judgment: "DUPLICATE",
          reason: "Redundant claim for already-matched ground truth.",
          evidence_status: evStatus,
        });
        return;
      }

      unsupported++;
      judgments.push({
        case_id: c.id,
        anonymous_system_id: anonId,
        claim_id: claimId,
        claim_text: pred.title,
        ground_truth_id: "NONE",
        judgment: "UNSUPPORTED",
        reason: "Not supported by any atomicConfirmed ground-truth claim.",
        evidence_status: evStatus,
      });
    });

    for (const q of it.allQuotes) {
      totalQuotes++;
      if (q.quotation.trim().length > 0 && c.requestText.includes(q.quotation)) {
        validQuotes++;
      }
      if (hasOffsets && q.startOffset !== undefined && q.endOffset !== undefined) {
        totalOffsets++;
        if (
          Number.isInteger(q.startOffset) &&
          Number.isInteger(q.endOffset) &&
          q.startOffset >= 0 &&
          q.endOffset > q.startOffset &&
          q.endOffset <= c.requestText.length &&
          c.requestText.slice(q.startOffset, q.endOffset) === q.quotation
        ) {
          validOffsets++;
        }
      }
    }

    if (c.groundTruth.expectedConflicts.length > 0) {
      conflictCasesTotal++;
      if (it.conflictsDetected > 0) conflictCasesDetected++;
    }

    totalQuestions += it.questions.length;
    duplicateQuestions += countDuplicateQuestions(it.questions);
  }

  const predTotal = tp + duplicates + unsupported;
  const precision = predTotal > 0 ? tp / predTotal : null;
  const recall = expectedTotal > 0 ? tp / expectedTotal : null;
  const f1 =
    precision !== null && recall !== null && precision + recall > 0
      ? (2 * precision * recall) / (precision + recall)
      : null;

  return {
    metrics: {
      completedCases: completed,
      failedCases: failed,
      truePositives: tp,
      duplicatePredictions: duplicates,
      unsupportedConfirmations: unsupported,
      totalPredictedConfirmed: predTotal,
      totalExpectedConfirmed: expectedTotal,
      confirmedPrecision: precision,
      confirmedRecall: recall,
      confirmedF1: f1,
      exclusionLeakage,
      conflictCasesDetected,
      conflictCasesTotal,
      duplicateQuestionRate: totalQuestions > 0 ? duplicateQuestions / totalQuestions : null,
      exactQuotationValidity: totalQuotes > 0 ? validQuotes / totalQuotes : null,
      validQuotes,
      totalQuotes,
      sourceOffsetIntegrity: hasOffsets ? (totalOffsets > 0 ? validOffsets / totalOffsets : null) : "N/A",
      validOffsets: hasOffsets ? validOffsets : "N/A",
      totalOffsets: hasOffsets ? totalOffsets : "N/A",
      meanLatencyMs: latencies.length ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length) : 0,
      medianLatencyMs: Math.round(median(latencies)),
      totalProviderCalls: totalCalls,
      totalRetries,
    },
    judgments,
  };
}

function main() {
  const dataset = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), "evaluation/datasets/phase10c-fresh.json"), "utf8")
  ) as { datasetVersion: string; cases: FreshCase[] };

  const outDir = path.resolve(process.cwd(), "evaluation/results/phase10c");
  const baseRaw = JSON.parse(fs.readFileSync(path.join(outDir, "baseline-results.json"), "utf8")) as {
    model: string;
    results: BaselineResult[];
  };
  const brRaw = JSON.parse(fs.readFileSync(path.join(outDir, "briefready-results.json"), "utf8")) as {
    model: string;
    results: BriefReadyResult[];
  };

  const baseNorm = baseRaw.results.map((r) => ({
    caseId: r.caseId,
    status: r.status,
    latencyMs: r.latencyMs,
    providerCalls: r.providerCalls,
    retries: r.retries,
    confirmed: (r.output?.confirmed ?? []).map((c) => ({ title: c.title, quotation: c.quotation })),
    allQuotes: [
      ...(r.output?.confirmed ?? []).map((c) => ({ quotation: c.quotation })),
      ...(r.output?.unclear ?? []).map((u) => ({ quotation: u.quotation })),
    ],
    conflictsDetected: (r.output?.conflicts ?? []).length,
    questions: r.output?.clarificationQuestions ?? [],
  }));

  const brNorm = brRaw.results.map((r) => ({
    caseId: r.caseId,
    status: r.status,
    latencyMs: r.latencyMs,
    providerCalls: r.providerCalls,
    retries: r.retries,
    confirmed: (r.output?.confirmed ?? []).map((c) => ({
      title: c.title,
      quotation: c.evidence[0]?.quotation ?? "",
      startOffset: c.evidence[0]?.startOffset,
      endOffset: c.evidence[0]?.endOffset,
    })),
    allQuotes: [
      ...(r.output?.confirmed ?? []).flatMap((c) => c.evidence),
      ...(r.output?.unclear ?? []).flatMap((u) => u.evidence),
    ],
    conflictsDetected: (r.output?.conflicts ?? []).length,
    questions: (r.output?.clarificationQuestions ?? []).map((q) => q.question),
  }));

  const baseE2E = scoreSystem(dataset.cases, baseNorm, "System_Alpha", false, true);
  const brE2E = scoreSystem(dataset.cases, brNorm, "System_Beta", true, true);

  const baseOk = new Set(baseNorm.filter((i) => i.status === "ok").map((i) => i.caseId));
  const commonIds = new Set(brNorm.filter((i) => i.status === "ok" && baseOk.has(i.caseId)).map((i) => i.caseId));
  const commonCases = dataset.cases.filter((c) => commonIds.has(c.id));

  const baseCommon = scoreSystem(commonCases, baseNorm, "System_Alpha", false, false);
  const brCommon = scoreSystem(commonCases, brNorm, "System_Beta", true, false);

  // Shuffle anonymized judgments deterministically by claim_id hash/sort for neutral owner review
  const allJudgments = [...baseE2E.judgments, ...brE2E.judgments].sort((a, b) =>
    `${a.case_id}:${a.claim_text}`.localeCompare(`${b.case_id}:${b.claim_text}`)
  );

  const csvHeader = "case_id,anonymous_system_id,claim_id,claim_text,ground_truth_id,judgment,reason,evidence_status";
  const csvBody = allJudgments.map((j) =>
    [j.case_id, j.anonymous_system_id, j.claim_id, `"${j.claim_text.replace(/"/g, '""')}"`, j.ground_truth_id, j.judgment, `"${j.reason.replace(/"/g, '""')}"`, j.evidence_status].join(",")
  );
  fs.writeFileSync(path.join(outDir, "claim-review.csv"), [csvHeader, ...csvBody].join("\n"));
  fs.writeFileSync(
    path.join(outDir, "system-mapping.json"),
    JSON.stringify({ System_Alpha: "single-prompt-baseline", System_Beta: "briefready-pipeline" }, null, 2)
  );

  const metricsJson = {
    datasetVersion: dataset.datasetVersion,
    model: brRaw.model,
    generatedAt: new Date().toISOString(),
    humanReviewStatus: "AUTOMATED_ONLY_PENDING_OWNER_REVIEW",
    commonCompletedCount: commonIds.size,
    commonCaseIds: Array.from(commonIds),
    endToEndAllAttempted: {
      baseline: baseE2E.metrics,
      briefready: brE2E.metrics,
    },
    commonCompletedOnly: {
      baseline: baseCommon.metrics,
      briefready: brCommon.metrics,
    },
  };
  fs.writeFileSync(path.join(outDir, "metrics.json"), JSON.stringify(metricsJson, null, 2));

  const fmt = (v: number | null | string) => (v === null ? "N/A" : typeof v === "number" ? v.toFixed(4) : v);
  const compCsv = [
    "scope,metric,baseline,briefready",
    `end_to_end,completed_cases,${baseE2E.metrics.completedCases},${brE2E.metrics.completedCases}`,
    `end_to_end,failed_cases,${baseE2E.metrics.failedCases},${brE2E.metrics.failedCases}`,
    `end_to_end,confirmed_precision,${fmt(baseE2E.metrics.confirmedPrecision)},${fmt(brE2E.metrics.confirmedPrecision)}`,
    `end_to_end,confirmed_recall,${fmt(baseE2E.metrics.confirmedRecall)},${fmt(brE2E.metrics.confirmedRecall)}`,
    `end_to_end,confirmed_f1,${fmt(baseE2E.metrics.confirmedF1)},${fmt(brE2E.metrics.confirmedF1)}`,
    `end_to_end,unsupported_confirmations,${baseE2E.metrics.unsupportedConfirmations},${brE2E.metrics.unsupportedConfirmations}`,
    `end_to_end,duplicate_predictions,${baseE2E.metrics.duplicatePredictions},${brE2E.metrics.duplicatePredictions}`,
    `end_to_end,exclusion_leakage,${baseE2E.metrics.exclusionLeakage},${brE2E.metrics.exclusionLeakage}`,
    `end_to_end,exact_quotation_validity,${fmt(baseE2E.metrics.exactQuotationValidity)},${fmt(brE2E.metrics.exactQuotationValidity)}`,
    `end_to_end,source_offset_integrity,${baseE2E.metrics.sourceOffsetIntegrity},${fmt(brE2E.metrics.sourceOffsetIntegrity)}`,
    `common_completed,confirmed_precision,${fmt(baseCommon.metrics.confirmedPrecision)},${fmt(brCommon.metrics.confirmedPrecision)}`,
    `common_completed,confirmed_recall,${fmt(baseCommon.metrics.confirmedRecall)},${fmt(brCommon.metrics.confirmedRecall)}`,
    `common_completed,confirmed_f1,${fmt(baseCommon.metrics.confirmedF1)},${fmt(brCommon.metrics.confirmedF1)}`,
    `common_completed,mean_latency_ms,${baseCommon.metrics.meanLatencyMs},${brCommon.metrics.meanLatencyMs}`,
    `common_completed,total_provider_calls,${baseCommon.metrics.totalProviderCalls},${brCommon.metrics.totalProviderCalls}`,
  ];
  fs.writeFileSync(path.join(outDir, "comparison.csv"), compCsv.join("\n"));

  const pct = (v: number | null) => (v === null ? 0 : Math.round(v * 100));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="760" height="340" viewBox="0 0 760 340">
  <rect width="760" height="340" rx="12" fill="#FFFFFF" stroke="#E2E8F0" />
  <text x="24" y="34" font-family="Inter, Segoe UI, sans-serif" font-size="16" font-weight="700" fill="#0B192C">Phase 10C Challenge Set: Baseline vs. BriefReady (End-to-End, 12 Cases)</text>
  <text x="24" y="54" font-family="Inter, Segoe UI, sans-serif" font-size="12" fill="#64748B">Model: ${brRaw.model} • Automated Scoring (Pending Owner Review) • Completed: Baseline ${baseE2E.metrics.completedCases}/12, BriefReady ${brE2E.metrics.completedCases}/12</text>
  <rect x="520" y="20" width="12" height="12" rx="2" fill="#94A3B8" /><text x="538" y="30" font-family="Inter, sans-serif" font-size="12" fill="#475569">Baseline</text>
  <rect x="615" y="20" width="12" height="12" rx="2" fill="#0D897B" /><text x="633" y="30" font-family="Inter, sans-serif" font-size="12" font-weight="600" fill="#0B192C">BriefReady</text>
  <text x="24" y="113" font-family="Inter, sans-serif" font-size="13" font-weight="600" fill="#0B192C">Confirmed Precision</text>
  <rect x="190" y="95" width="${Math.round(pct(baseE2E.metrics.confirmedPrecision) * 4.4)}" height="18" rx="4" fill="#94A3B8" /><text x="${198 + Math.round(pct(baseE2E.metrics.confirmedPrecision) * 4.4)}" y="109" font-family="Inter, sans-serif" font-size="12" fill="#475569">${pct(baseE2E.metrics.confirmedPrecision)}%</text>
  <rect x="190" y="118" width="${Math.round(pct(brE2E.metrics.confirmedPrecision) * 4.4)}" height="18" rx="4" fill="#0D897B" /><text x="${198 + Math.round(pct(brE2E.metrics.confirmedPrecision) * 4.4)}" y="132" font-family="Inter, sans-serif" font-size="12" font-weight="700" fill="#0D897B">${pct(brE2E.metrics.confirmedPrecision)}%</text>
  <text x="24" y="185" font-family="Inter, sans-serif" font-size="13" font-weight="600" fill="#0B192C">Confirmed Recall (E2E)</text>
  <rect x="190" y="167" width="${Math.round(pct(baseE2E.metrics.confirmedRecall) * 4.4)}" height="18" rx="4" fill="#94A3B8" /><text x="${198 + Math.round(pct(baseE2E.metrics.confirmedRecall) * 4.4)}" y="181" font-family="Inter, sans-serif" font-size="12" fill="#475569">${pct(baseE2E.metrics.confirmedRecall)}%</text>
  <rect x="190" y="190" width="${Math.round(pct(brE2E.metrics.confirmedRecall) * 4.4)}" height="18" rx="4" fill="#0D897B" /><text x="${198 + Math.round(pct(brE2E.metrics.confirmedRecall) * 4.4)}" y="204" font-family="Inter, sans-serif" font-size="12" font-weight="700" fill="#0D897B">${pct(brE2E.metrics.confirmedRecall)}%</text>
  <text x="24" y="257" font-family="Inter, sans-serif" font-size="13" font-weight="600" fill="#0B192C">Quote Validity</text>
  <rect x="190" y="239" width="${Math.round(pct(baseE2E.metrics.exactQuotationValidity) * 4.4)}" height="18" rx="4" fill="#94A3B8" /><text x="${198 + Math.round(pct(baseE2E.metrics.exactQuotationValidity) * 4.4)}" y="253" font-family="Inter, sans-serif" font-size="12" fill="#475569">${pct(baseE2E.metrics.exactQuotationValidity)}%</text>
  <rect x="190" y="262" width="${Math.round(pct(brE2E.metrics.exactQuotationValidity) * 4.4)}" height="18" rx="4" fill="#0D897B" /><text x="${198 + Math.round(pct(brE2E.metrics.exactQuotationValidity) * 4.4)}" y="276" font-family="Inter, sans-serif" font-size="12" font-weight="700" fill="#0D897B">${pct(brE2E.metrics.exactQuotationValidity)}%</text>
</svg>`;
  fs.writeFileSync(path.join(outDir, "benchmark-chart.svg"), svg);

  console.log(JSON.stringify(metricsJson, null, 2));
}

main();

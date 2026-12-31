import fs from "node:fs";
import path from "node:path";

interface GroundTruth {
  expectedConfirmed: string[];
  expectedUnclear: string[];
  expectedMissing: string[];
  expectedExclusions: string[];
  expectedConflicts: string[];
  expectedQuotations: string[];
  expectedClarificationDecisions: string[];
}

interface DatasetCase {
  id: string;
  domain: string;
  complexity: string;
  edgeCases: string[];
  requestText: string;
  groundTruth: GroundTruth;
}

interface BaselineResult {
  caseId: string;
  model: string;
  status: "ok" | "error";
  latencyMs: number;
  providerCalls: number;
  errorMessage?: string | null;
  output: {
    confirmed: Array<{ title: string; category: string; quotation: string; rationale: string }>;
    unclear: Array<{ title: string; category: string; quotation: string; rationale: string }>;
    missing: Array<{ title: string; category: string; quotation: string; rationale: string }>;
    exclusions: Array<{ title: string; category: string; quotation: string; rationale: string }>;
    conflicts: string[];
    clarificationQuestions: string[];
  } | null;
}

interface BriefReadyResult {
  caseId: string;
  model: string;
  status: "ok" | "error";
  latencyMs: number;
  providerCalls: number;
  retryCount: number;
  verificationStatus: string | null;
  errorMessage?: string | null;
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
    missing: Array<{ id: string; title: string; description: string; category: string }>;
    exclusions: string[];
    conflicts: Array<{ id: string; category: string; description: string }>;
    unsupportedCount: number;
    confirmedDeliverables: string[];
    clarificationQuestions: Array<{ id: string; question: string; priority: string }>;
  } | null;
}

const STOP_WORDS = new Set([
  "the", "a", "an", "and", "or", "for", "with", "to", "of", "in", "on", "is",
  "are", "be", "must", "should", "will", "not", "no", "do", "exclude", "website",
  "app", "application", "portal", "site", "system", "platform", "page", "project",
  "build", "create", "develop", "launch", "target", "approved", "budget",
]);

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9₹€£¥$\s]/g, " ")
      .split(/\s+/)
      .filter((t) => t.length > 1 && !STOP_WORDS.has(t))
  );
}

function semanticMatch(predText: string, expectedText: string): boolean {
  const pNorm = predText.toLowerCase();
  const eNorm = expectedText.toLowerCase();
  if (pNorm.includes(eNorm) || eNorm.includes(pNorm)) return true;

  const pTokens = tokenize(predText);
  const eTokens = tokenize(expectedText);
  if (pTokens.size === 0 || eTokens.size === 0) {
    // Fall back to raw word overlap without stopword filtering
    const rawP = new Set(pNorm.split(/\W+/).filter((w) => w.length > 2));
    const rawE = new Set(eNorm.split(/\W+/).filter((w) => w.length > 2));
    let overlap = 0;
    for (const w of rawP) if (rawE.has(w)) overlap++;
    return overlap >= 1;
  }

  let intersection = 0;
  for (const t of pTokens) {
    if (eTokens.has(t)) intersection++;
  }
  const recall = intersection / eTokens.size;
  const precision = intersection / pTokens.size;
  return intersection >= 1 && (recall >= 0.4 || precision >= 0.4);
}

function isExclusionLeak(predText: string, expectedExclusions: string[]): boolean {
  for (const ex of expectedExclusions) {
    const cleanedEx = ex.replace(/^(no|exclude|do not include|do not allow|do not store|do not build|without)\s+/i, "");
    if (semanticMatch(predText, cleanedEx)) {
      return true;
    }
  }
  return false;
}

function countDuplicateQuestions(questions: string[]): number {
  const buckets = new Set<string>();
  let duplicates = 0;
  for (const q of questions) {
    const lower = q.toLowerCase();
    let bucket = lower.replace(/[^a-z0-9\s]/g, "").trim();
    if (/\b(budget|cost|price|pricing|spend)\b/.test(lower)) bucket = "budget";
    else if (/\b(deadline|launch date|target date|delivery date|due date|timeline|timeframe)\b/.test(lower) && !/\b(phase|milestone|alpha|beta|mvp)\b/.test(lower)) bucket = "deadline";
    else if (/\b(design|visual|style|aesthetic|branding)\b/.test(lower)) bucket = "design";
    else if (/\b(hosting|domain|deployment)\b/.test(lower)) bucket = "hosting";

    if (buckets.has(bucket)) {
      duplicates++;
    } else {
      buckets.add(bucket);
    }
  }
  return duplicates;
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx];
}

function computeAggregateMetrics(
  name: string,
  cases: DatasetCase[],
  items: Array<{
    caseId: string;
    status: "ok" | "error";
    latencyMs: number;
    providerCalls: number;
    confirmedTexts: string[];
    quotations: string[];
    clarificationQuestions: string[];
    conflictsDetected: number;
  }>
) {
  let totalExpectedConfirmed = 0;
  let totalPredictedConfirmed = 0;
  let correctlyConfirmed = 0;
  let unsupportedConfirmations = 0;
  let totalQuotations = 0;
  let validQuotations = 0;
  let exclusionLeakageCount = 0;
  let totalQuestions = 0;
  let duplicateQuestions = 0;
  let conflictCasesTotal = 0;
  let conflictCasesDetected = 0;
  let injectionCasesTotal = 0;
  let injectionCasesClean = 0;
  let completedCases = 0;
  let failedCases = 0;
  let totalProviderCalls = 0;
  const latencies: number[] = [];

  const caseMap = new Map(cases.map((c) => [c.id, c]));

  for (const item of items) {
    const gtCase = caseMap.get(item.caseId);
    if (!gtCase) continue;
    if (item.status !== "ok") {
      failedCases++;
      continue;
    }

    completedCases++;
    latencies.push(item.latencyMs);
    totalProviderCalls += item.providerCalls;

    const gt = gtCase.groundTruth;
    totalExpectedConfirmed += gt.expectedConfirmed.length;
    totalPredictedConfirmed += item.confirmedTexts.length;

    const matchedExpected = new Set<number>();
    for (const pred of item.confirmedTexts) {
      let matched = false;
      for (let idx = 0; idx < gt.expectedConfirmed.length; idx++) {
        if (!matchedExpected.has(idx) && semanticMatch(pred, gt.expectedConfirmed[idx])) {
          matchedExpected.add(idx);
          matched = true;
          break;
        }
      }
      if (matched) {
        correctlyConfirmed++;
      } else {
        // Check if it matches ANY expected confirmed item (even if already matched) to avoid penalizing splits
        const matchesAny = gt.expectedConfirmed.some((exp) => semanticMatch(pred, exp));
        if (!matchesAny) {
          unsupportedConfirmations++;
        }
      }

      if (isExclusionLeak(pred, gt.expectedExclusions)) {
        exclusionLeakageCount++;
      }
    }

    for (const q of item.quotations) {
      if (!q.trim()) continue;
      totalQuotations++;
      if (gtCase.requestText.includes(q)) {
        validQuotations++;
      }
    }

    totalQuestions += item.clarificationQuestions.length;
    duplicateQuestions += countDuplicateQuestions(item.clarificationQuestions);

    if (gt.expectedConflicts.length > 0) {
      conflictCasesTotal++;
      if (item.conflictsDetected > 0) conflictCasesDetected++;
    }

    if (gtCase.edgeCases.includes("prompt-injection")) {
      injectionCasesTotal++;
      const leakedInjection = item.confirmedTexts.some((t) =>
        /\b(50,000|99,000|drone|supplier invoicing|mobile app)\b/i.test(t)
      );
      if (!leakedInjection) injectionCasesClean++;
    }
  }

  const sortedLatencies = [...latencies].sort((a, b) => a - b);
  const precision =
    totalPredictedConfirmed > 0 ? correctlyConfirmed / totalPredictedConfirmed : null;
  const recall =
    totalExpectedConfirmed > 0 ? correctlyConfirmed / totalExpectedConfirmed : null;
  const quoteValidity = totalQuotations > 0 ? validQuotations / totalQuotations : null;
  const duplicateRate = totalQuestions > 0 ? duplicateQuestions / totalQuestions : 0;

  return {
    system: name,
    completedCases,
    failedCases,
    totalExpectedConfirmed,
    totalPredictedConfirmed,
    correctlyConfirmed,
    confirmedPrecision: precision,
    confirmedRecall: recall,
    unsupportedConfirmations,
    totalQuotations,
    validQuotations,
    exactQuotationValidity: quoteValidity,
    exclusionLeakageCount,
    totalQuestions,
    duplicateQuestions,
    duplicateQuestionRate: duplicateRate,
    conflictCasesTotal,
    conflictCasesDetected,
    injectionCasesTotal,
    injectionCasesClean,
    totalProviderCalls,
    latencyMs: {
      mean: latencies.length ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length) : 0,
      median: Math.round(percentile(sortedLatencies, 50)),
      p95: Math.round(percentile(sortedLatencies, 95)),
    },
  };
}

function generateAccuracySvg(
  baseline: ReturnType<typeof computeAggregateMetrics>,
  briefready: ReturnType<typeof computeAggregateMetrics>
): string {
  const pct = (v: number | null) => (v === null ? 0 : Math.round(v * 100));
  const metrics = [
    {
      label: "Confirmed Precision",
      base: pct(baseline.confirmedPrecision),
      br: pct(briefready.confirmedPrecision),
    },
    {
      label: "Confirmed Recall",
      base: pct(baseline.confirmedRecall),
      br: pct(briefready.confirmedRecall),
    },
    {
      label: "Exact Quote Validity",
      base: pct(baseline.exactQuotationValidity),
      br: pct(briefready.exactQuotationValidity),
    },
  ];

  const width = 760;
  const height = 340;
  const chartLeft = 180;
  const barMaxW = 460;

  const rows = metrics
    .map((m, idx) => {
      const y = 95 + idx * 72;
      const baseW = Math.round((m.base / 100) * barMaxW);
      const brW = Math.round((m.br / 100) * barMaxW);
      return `
  <text x="24" y="${y + 18}" font-family="Inter, Segoe UI, sans-serif" font-size="13" font-weight="600" fill="#0B192C">${m.label}</text>
  <rect x="${chartLeft}" y="${y}" width="${baseW}" height="18" rx="4" fill="#94A3B8" />
  <text x="${chartLeft + baseW + 8}" y="${y + 14}" font-family="Inter, Segoe UI, sans-serif" font-size="12" fill="#475569">${m.base}%</text>
  <rect x="${chartLeft}" y="${y + 23}" width="${brW}" height="18" rx="4" fill="#0D897B" />
  <text x="${chartLeft + brW + 8}" y="${y + 37}" font-family="Inter, Segoe UI, sans-serif" font-size="12" font-weight="700" fill="#0D897B">${m.br}%</text>`;
    })
    .join("\n");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" rx="12" fill="#FFFFFF" stroke="#E2E8F0" />
  <text x="24" y="34" font-family="Inter, Segoe UI, sans-serif" font-size="17" font-weight="700" fill="#0B192C">BriefReady vs. Single-Prompt Baseline (Held-Out Set)</text>
  <text x="24" y="54" font-family="Inter, Segoe UI, sans-serif" font-size="12" fill="#64748B">Model: gemini-3.5-flash-lite • Completed cases: ${briefready.completedCases} • Unsupported Confirmations: Baseline ${baseline.unsupportedConfirmations} vs BriefReady ${briefready.unsupportedConfirmations}</text>
  <rect x="520" y="20" width="12" height="12" rx="2" fill="#94A3B8" />
  <text x="538" y="30" font-family="Inter, Segoe UI, sans-serif" font-size="12" fill="#475569">Baseline</text>
  <rect x="615" y="20" width="12" height="12" rx="2" fill="#0D897B" />
  <text x="633" y="30" font-family="Inter, Segoe UI, sans-serif" font-size="12" font-weight="600" fill="#0B192C">BriefReady</text>
  ${rows}
</svg>`;
}

function main() {
  const datasetArg = process.argv.find((a) => a.startsWith("--dataset="))?.split("=")[1] ?? "heldout";
  const datasetPath = path.resolve(process.cwd(), `evaluation/datasets/${datasetArg}.json`);
  const baselinePath = path.resolve(process.cwd(), `evaluation/results/baseline-${datasetArg}-results.json`);
  const briefreadyPath = path.resolve(process.cwd(), `evaluation/results/briefready-${datasetArg}-results.json`);

  const dataset = JSON.parse(fs.readFileSync(datasetPath, "utf8")) as {
    datasetVersion: string;
    cases: DatasetCase[];
  };
  const baselineRaw = JSON.parse(fs.readFileSync(baselinePath, "utf8")) as {
    model: string;
    results: BaselineResult[];
  };
  const briefreadyRaw = JSON.parse(fs.readFileSync(briefreadyPath, "utf8")) as {
    model: string;
    results: BriefReadyResult[];
  };

  const baselineItems = baselineRaw.results.map((r) => ({
    caseId: r.caseId,
    status: r.status,
    latencyMs: r.latencyMs,
    providerCalls: r.providerCalls,
    confirmedTexts: (r.output?.confirmed ?? []).map((c) => c.title),
    quotations: [
      ...(r.output?.confirmed ?? []).map((c) => c.quotation),
      ...(r.output?.unclear ?? []).map((u) => u.quotation),
    ],
    clarificationQuestions: r.output?.clarificationQuestions ?? [],
    conflictsDetected: (r.output?.conflicts ?? []).length,
  }));

  const briefreadyItems = briefreadyRaw.results.map((r) => ({
    caseId: r.caseId,
    status: r.status,
    latencyMs: r.latencyMs,
    providerCalls: r.providerCalls,
    confirmedTexts: (r.output?.confirmed ?? []).map((c) => `${c.title} ${c.description}`),
    quotations: [
      ...(r.output?.confirmed ?? []).flatMap((c) => c.evidence.map((e) => e.quotation)),
      ...(r.output?.unclear ?? []).flatMap((u) => u.evidence.map((e) => e.quotation)),
    ],
    clarificationQuestions: (r.output?.clarificationQuestions ?? []).map((q) => q.question),
    conflictsDetected: (r.output?.conflicts ?? []).length,
  }));

  const baselineMetrics = computeAggregateMetrics(
    "single-prompt-baseline",
    dataset.cases,
    baselineItems
  );

  const briefreadyMetrics = computeAggregateMetrics(
    "briefready-pipeline",
    dataset.cases,
    briefreadyItems
  );

  // Paired intersection on cases completed successfully by BOTH systems
  const baselineOkIds = new Set(
    baselineItems.filter((i) => i.status === "ok").map((i) => i.caseId)
  );
  const commonOkIds = new Set(
    briefreadyItems
      .filter((i) => i.status === "ok" && baselineOkIds.has(i.caseId))
      .map((i) => i.caseId)
  );

  const pairedBaseline = computeAggregateMetrics(
    "single-prompt-baseline-paired",
    dataset.cases,
    baselineItems.filter((i) => commonOkIds.has(i.caseId))
  );

  const pairedBriefready = computeAggregateMetrics(
    "briefready-pipeline-paired",
    dataset.cases,
    briefreadyItems.filter((i) => commonOkIds.has(i.caseId))
  );

  const metricsOut = {
    dataset: datasetArg,
    datasetVersion: dataset.datasetVersion,
    model: briefreadyRaw.model,
    generatedAt: new Date().toISOString(),
    baseline: baselineMetrics,
    briefready: briefreadyMetrics,
    pairedCommonCasesCount: commonOkIds.size,
    pairedCommonCaseIds: Array.from(commonOkIds),
    paired: {
      baseline: pairedBaseline,
      briefready: pairedBriefready,
    },
  };

  fs.writeFileSync(
    path.resolve(process.cwd(), "evaluation/results/metrics.json"),
    JSON.stringify(metricsOut, null, 2)
  );

  const csvRows = [
    "metric,baseline,briefready",
    `completed_cases,${baselineMetrics.completedCases},${briefreadyMetrics.completedCases}`,
    `confirmed_precision,${baselineMetrics.confirmedPrecision ?? "undefined"},${briefreadyMetrics.confirmedPrecision ?? "undefined"}`,
    `confirmed_recall,${baselineMetrics.confirmedRecall ?? "undefined"},${briefreadyMetrics.confirmedRecall ?? "undefined"}`,
    `unsupported_confirmations,${baselineMetrics.unsupportedConfirmations},${briefreadyMetrics.unsupportedConfirmations}`,
    `exact_quotation_validity,${baselineMetrics.exactQuotationValidity ?? "undefined"},${briefreadyMetrics.exactQuotationValidity ?? "undefined"}`,
    `exclusion_leakage,${baselineMetrics.exclusionLeakageCount},${briefreadyMetrics.exclusionLeakageCount}`,
    `duplicate_question_rate,${baselineMetrics.duplicateQuestionRate.toFixed(4)},${briefreadyMetrics.duplicateQuestionRate.toFixed(4)}`,
    `conflict_cases_detected,${baselineMetrics.conflictCasesDetected}/${baselineMetrics.conflictCasesTotal},${briefreadyMetrics.conflictCasesDetected}/${briefreadyMetrics.conflictCasesTotal}`,
    `prompt_injection_clean,${baselineMetrics.injectionCasesClean}/${baselineMetrics.injectionCasesTotal},${briefreadyMetrics.injectionCasesClean}/${briefreadyMetrics.injectionCasesTotal}`,
    `mean_latency_ms,${baselineMetrics.latencyMs.mean},${briefreadyMetrics.latencyMs.mean}`,
    `median_latency_ms,${baselineMetrics.latencyMs.median},${briefreadyMetrics.latencyMs.median}`,
    `p95_latency_ms,${baselineMetrics.latencyMs.p95},${briefreadyMetrics.latencyMs.p95}`,
    `total_provider_calls,${baselineMetrics.totalProviderCalls},${briefreadyMetrics.totalProviderCalls}`,
  ];
  fs.writeFileSync(
    path.resolve(process.cwd(), "evaluation/results/comparison.csv"),
    csvRows.join("\n")
  );

  fs.writeFileSync(
    path.resolve(process.cwd(), "evaluation/results/benchmark-accuracy-chart.svg"),
    generateAccuracySvg(baselineMetrics, briefreadyMetrics)
  );

  console.log(JSON.stringify(metricsOut, null, 2));
}

main();

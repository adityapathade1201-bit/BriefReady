import fs from "node:fs";
import path from "node:path";
import { analyzeAndVerifyRequest } from "@/lib/ai/analyze-and-verify";
import { GeminiProvider } from "@/lib/ai/gemini-provider";

try {
  process.loadEnvFile(path.resolve(process.cwd(), ".env.local"));
} catch {
  // Ignore if .env.local does not exist
}

interface DatasetCase {
  id: string;
  domain: string;
  complexity: string;
  edgeCases: string[];
  requestText: string;
}

function parseArgs() {
  const args = process.argv.slice(2);
  let dataset = "heldout";
  let limit = Infinity;
  let delayMs = 3000;
  for (const arg of args) {
    if (arg.startsWith("--dataset=")) dataset = arg.split("=")[1];
    if (arg.startsWith("--limit=")) limit = Number(arg.split("=")[1]);
    if (arg.startsWith("--delay-ms=")) delayMs = Number(arg.split("=")[1]);
  }
  return { dataset, limit, delayMs };
}

async function main() {
  const { dataset, limit, delayMs } = parseArgs();
  const datasetPath = path.resolve(process.cwd(), `evaluation/datasets/${dataset}.json`);
  const rawDataset = JSON.parse(fs.readFileSync(datasetPath, "utf8")) as {
    datasetVersion: string;
    cases: DatasetCase[];
  };

  const provider = new GeminiProvider();
  const selectedCases = rawDataset.cases.slice(0, limit);

  const resultsPath = path.resolve(
    process.cwd(),
    `evaluation/results/briefready-${dataset}-results.json`
  );

  let existingResults: Record<string, unknown>[] = [];
  if (fs.existsSync(resultsPath)) {
    try {
      const prev = JSON.parse(fs.readFileSync(resultsPath, "utf8"));
      if (Array.isArray(prev.results)) existingResults = prev.results;
    } catch {}
  }
  const doneIds = new Set(
    existingResults
      .filter((r) => (r as { status?: string }).status === "ok")
      .map((r) => (r as { caseId: string }).caseId)
  );
  const results = existingResults.filter((r) =>
    doneIds.has((r as { caseId: string }).caseId)
  );

  for (let i = 0; i < selectedCases.length; i++) {
    const item = selectedCases[i];
    if (doneIds.has(item.id)) {
      console.log(`[briefready] skipping ${item.id} (already completed)`);
      continue;
    }

    const start = Date.now();
    let status: "ok" | "error" = "ok";
    let errorMessage: string | null = null;
    let responsePayload: Awaited<ReturnType<typeof analyzeAndVerifyRequest>> | null = null;

    try {
      responsePayload = await analyzeAndVerifyRequest({
        requestId: `eval-${dataset}-${item.id}`,
        originalRequest: {
          id: `req-${dataset}-${item.id}`,
          sourceId: `req-${dataset}-${item.id}`,
          rawText: item.requestText,
          submittedAt: new Date().toISOString(),
          characterCount: item.requestText.length,
        },
        extractionProvider: provider,
        verificationProvider: provider,
      });
    } catch (err) {
      status = "error";
      errorMessage = err instanceof Error ? err.message : "Unknown BriefReady error";
    }

    const latencyMs = Date.now() - start;
    const extractionAttempts = responsePayload?.metadata?.extractionAttempts ?? 0;
    const verificationAttempts = responsePayload?.metadata?.verificationAttempts ?? 0;
    const providerCalls = responsePayload
      ? extractionAttempts + verificationAttempts
      : 1;
    const retries = Math.max(0, providerCalls - (responsePayload?.verificationStatus === "VerificationIncomplete" ? 1 : 2));

    results.push({
      caseId: item.id,
      model: provider.modelName,
      status,
      latencyMs,
      providerCalls,
      retryCount: retries,
      verificationStatus: responsePayload?.verificationStatus ?? null,
      errorMessage,
      output: responsePayload
        ? {
            confirmed: responsePayload.classifications.confirmed,
            unclear: responsePayload.classifications.unclear,
            missing: responsePayload.classifications.missing,
            exclusions: responsePayload.brief.exclusions,
            conflicts: responsePayload.conflicts,
            unsupportedCount: responsePayload.classifications.unsupported.length,
            confirmedDeliverables: responsePayload.brief.confirmedDeliverables,
            clarificationQuestions: responsePayload.brief.clarificationQuestions,
            readiness: responsePayload.readiness,
          }
        : null,
    });

    console.log(
      `[briefready] ${item.id} (${i + 1}/${selectedCases.length}) -> ${status} (${latencyMs}ms, verification=${responsePayload?.verificationStatus ?? "n/a"})`
    );

    fs.mkdirSync(path.dirname(resultsPath), { recursive: true });
    fs.writeFileSync(
      resultsPath,
      JSON.stringify(
        {
          runner: "briefready-pipeline",
          dataset,
          datasetVersion: rawDataset.datasetVersion,
          model: provider.modelName,
          generatedAt: new Date().toISOString(),
          totalCasesInSplit: rawDataset.cases.length,
          attemptedCases: results.length,
          results,
        },
        null,
        2
      )
    );

    if (i < selectedCases.length - 1 && delayMs > 0) {
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

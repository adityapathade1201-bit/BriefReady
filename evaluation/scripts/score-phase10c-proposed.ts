import fs from "node:fs";
import path from "node:path";

const PROPOSED_CORRECTIONS: Record<string, { gtId: string; reason: string }> = {
  "p10c-06-System_Alpha-c4": { gtId: "gt-06-4", reason: "AI-assisted semantic review: matches Phase 1 prototype deadline (Jan 10, 2028) via quotation." },
  "p10c-06-System_Alpha-c5": { gtId: "gt-06-5", reason: "AI-assisted semantic review: matches Final public launch deadline (Jan 25, 2028) via quotation." },
  "p10c-06-System_Alpha-c6": { gtId: "gt-06-6", reason: "AI-assisted semantic review: matches Budget USD 7,500 via quotation." },
  "p10c-10-System_Alpha-c2": { gtId: "gt-10-2", reason: "AI-assisted semantic review: matches prospect intro-call scheduling feature." },
  "p10c-10-System_Alpha-c3": { gtId: "gt-10-3", reason: "AI-assisted semantic review: matches call outcome logging feature." },
  "p10c-06-System_Beta-c4": { gtId: "gt-06-4", reason: "AI-assisted semantic review: matches Phase 1 prototype deadline (Jan 10, 2028) via quotation." },
  "p10c-06-System_Beta-c5": { gtId: "gt-06-5", reason: "AI-assisted semantic review: matches Final public launch deadline (Jan 25, 2028) via quotation." },
  "p10c-06-System_Beta-c6": { gtId: "gt-06-6", reason: "AI-assisted semantic review: matches Budget USD 7,500 via quotation." },
  "p10c-08-System_Beta-c4": { gtId: "gt-08-4", reason: "AI-assisted semantic review: matches Development budget USD 5,000 via quotation." },
  "p10c-08-System_Beta-c5": { gtId: "gt-08-5", reason: "AI-assisted semantic review: matches Launch marketing budget USD 2,000 via quotation." },
  "p10c-10-System_Beta-c2": { gtId: "gt-10-2", reason: "AI-assisted semantic review: matches prospect intro-call scheduling feature." },
  "p10c-10-System_Beta-c3": { gtId: "gt-10-3", reason: "AI-assisted semantic review: matches call outcome logging feature." },
};

function parseCsvRow(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"' && line[i + 1] === '"') {
      cur += '"';
      i++;
    } else if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === "," && !inQuotes) {
      out.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function main() {
  const dir = path.resolve(process.cwd(), "evaluation/results/phase10c");
  const rawCsv = fs.readFileSync(path.join(dir, "claim-review.csv"), "utf8").trim().split(/\r?\n/);
  const mapping = JSON.parse(fs.readFileSync(path.join(dir, "system-mapping.json"), "utf8")) as Record<string, string>;
  const dataset = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), "evaluation/datasets/phase10c-fresh.json"), "utf8")
  ) as { cases: Array<{ id: string; groundTruth: { atomicConfirmed: unknown[] } }> };

  const totalExpected = dataset.cases.reduce((acc, c) => acc + c.groundTruth.atomicConfirmed.length, 0);

  const header = `${rawCsv[0]},review_status`;
  const proposedLines: string[] = [header];

  const counts: Record<string, { tp: number; fp: number }> = {
    "single-prompt-baseline": { tp: 0, fp: 0 },
    "briefready-pipeline": { tp: 0, fp: 0 },
  };

  for (let i = 1; i < rawCsv.length; i++) {
    const cols = parseCsvRow(rawCsv[i]);
    const [caseId, anonId, claimId, claimText, gtId, judgment, reason, evidenceStatus] = cols;
    const sysName = mapping[anonId];
    const corr = PROPOSED_CORRECTIONS[claimId];

    const finalGtId = corr ? corr.gtId : gtId;
    const finalJudgment = corr ? "TP" : judgment;
    const finalReason = corr ? corr.reason : reason;
    const reviewStatus = corr
      ? "AI_ASSISTED_SEMANTIC_REVIEW_PENDING_OWNER_CONFIRMATION"
      : "AUTOMATED_MATCH_PENDING_OWNER_CONFIRMATION";

    if (finalJudgment === "TP") counts[sysName].tp++;
    else counts[sysName].fp++;

    proposedLines.push(
      [
        caseId,
        anonId,
        claimId,
        `"${claimText.replace(/"/g, '""')}"`,
        finalGtId,
        finalJudgment,
        `"${finalReason.replace(/"/g, '""')}"`,
        evidenceStatus,
        reviewStatus,
      ].join(",")
    );
  }

  fs.writeFileSync(path.join(dir, "proposed-claim-review.csv"), proposedLines.join("\n"));

  const buildMetrics = (sys: "single-prompt-baseline" | "briefready-pipeline") => {
    const tp = counts[sys].tp;
    const fp = counts[sys].fp;
    const fn = totalExpected - tp;
    const precision = tp + fp > 0 ? tp / (tp + fp) : null;
    const recall = totalExpected > 0 ? tp / totalExpected : null;
    const f1 = precision !== null && recall !== null && precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : null;
    return { tp, fp, fn, totalExpected, precision, recall, f1 };
  };

  const out = {
    reviewStatus: "AI_ASSISTED_SEMANTIC_REVIEW_PENDING_OWNER_CONFIRMATION",
    note: "Generated reproducibly from evaluation/results/phase10c/proposed-claim-review.csv. Not independent human review.",
    correctedClaimsCount: Object.keys(PROPOSED_CORRECTIONS).length,
    endToEndAllAttempted: {
      baseline: buildMetrics("single-prompt-baseline"),
      briefready: buildMetrics("briefready-pipeline"),
    },
  };

  fs.writeFileSync(path.join(dir, "proposed-reviewed-metrics.json"), JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
}

main();

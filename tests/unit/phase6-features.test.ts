import { afterEach, describe, expect, it, vi } from "vitest";
import {
  compareVersionSnapshots,
  editRequirementInState,
  initWorkingBriefState,
  MAX_VERSION_SNAPSHOTS,
  restoreVersionInState,
  saveExplicitRevisionInState,
} from "@/lib/brief/editor-state";
import { computeExplainableReadiness } from "@/lib/brief/readiness";
import { DEMO_SCENARIOS } from "@/lib/demo/scenarios";
import {
  acquireConcurrencySlot,
  checkDistributedQuota,
  checkRateLimit,
  resetRateLimitForTests,
} from "@/lib/security/rate-guard";
import { StructuredProjectBriefSchema } from "@/schemas/brief";
import { VerifiedAnalyzeSuccessResponseSchema } from "@/schemas/verification";

describe("Phase 6: Explainable Readiness, Version History, Demo Snapshots, and Quota Protection", () => {
  afterEach(() => {
    resetRateLimitForTests();
    vi.restoreAllMocks();
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
  });

  it("validates all 3 curated demo scenarios against VerifiedAnalyzeSuccessResponseSchema and StructuredProjectBriefSchema", () => {
    expect(DEMO_SCENARIOS).toHaveLength(3);
    for (const scenario of DEMO_SCENARIOS) {
      expect(
        VerifiedAnalyzeSuccessResponseSchema.safeParse(scenario.offlineSnapshot)
          .success
      ).toBe(true);
      expect(
        StructuredProjectBriefSchema.safeParse(scenario.offlineSnapshot.brief)
          .success
      ).toBe(true);
    }
  });

  it("computes deterministic readiness breakdown without double-counting or rewarding unsupported edits", () => {
    const baseState = initWorkingBriefState(DEMO_SCENARIOS[0].offlineSnapshot);
    const initial = baseState.explainableReadiness;

    expect(initial.readinessStatus).toBe("Needs clarification");
    expect(initial.confirmedCount).toBe(3);
    expect(initial.unclearCount).toBe(3);
    expect(initial.missingCount).toBe(1);
    expect(initial.calculationExplanation).toContain(
      "structural brief completeness"
    );

    // Human edit on a Confirmed requirement must downgrade it and lower confirmed count
    const afterEdit = editRequirementInState(
      baseState,
      "dem-a-1",
      {
        title: "Edited restaurant website",
        description: "Changed scope.",
      }
    );
    expect(afterEdit.explainableReadiness.confirmedCount).toBe(2);
    expect(afterEdit.explainableReadiness.unclearCount).toBe(4);

    // Conflict-aware readiness
    const conflictCheck = computeExplainableReadiness(
      baseState.workingBrief,
      [
        {
          id: "c-1",
          category: "Budget",
          description: "Conflicting budgets.",
          quotations: ["25k", "40k"],
          requirementIds: ["dem-a-6"],
        },
      ],
      true,
      0
    );
    expect(conflictCheck.detectedConflictsCount).toBe(1);
    expect(
      conflictCheck.categories.find((c) => c.key === "budget")?.hasConflict
    ).toBe(true);
  });

  it("preserves immutable version snapshots, compares diffs, restores versions, and bounds history", () => {
    let state = initWorkingBriefState(DEMO_SCENARIOS[0].offlineSnapshot);
    const v1Title = state.versions[0].brief.requirements[0].title;

    state = editRequirementInState(state, "dem-a-1", {
      title: "Modified Title",
      description: "Modified desc.",
    });

    // Mutating current brief must NOT mutate v1 snapshot
    expect(state.versions[0].brief.requirements[0].title).toBe(v1Title);
    expect(state.versions).toHaveLength(2);

    const diff = compareVersionSnapshots(state.versions[0], state.versions[1]);
    expect(diff.fromVersion).toBe(1);
    expect(diff.toVersion).toBe(2);
    expect(diff.newlyUnclear).toContain("Modified Title");

    const restored = restoreVersionInState(state, 1);
    expect(restored.workingBrief.requirements[0].title).toBe(v1Title);
    expect(restored.versions).toHaveLength(3);

    // Bound check (MAX_VERSION_SNAPSHOTS = 15)
    for (let i = 0; i < 20; i++) {
      state = saveExplicitRevisionInState(state, `Rev ${i}`);
    }
    expect(state.versions.length).toBeLessThanOrEqual(MAX_VERSION_SNAPSHOTS);
  });

  it("enforces per-client, global, concurrency limits and falls back gracefully if Redis fails", async () => {
    // Global quota check
    const r1 = checkRateLimit("client-a", 1000, 10, 60000, 2, 3);
    const r2 = checkRateLimit("client-b", 1000, 10, 60000, 2, 3);
    expect(r1.allowed).toBe(true);
    expect(r2.allowed).toBe(false);
    expect(r2.reason).toBe("GLOBAL_QUOTA");

    resetRateLimitForTests();

    // Graceful fallback when Upstash Redis REST fails
    process.env.UPSTASH_REDIS_REST_URL = "https://mock-redis.upstash.io";
    process.env.UPSTASH_REDIS_REST_TOKEN = "mock-token";
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(
      new Error("Redis unreachable")
    );

    const res = await checkDistributedQuota("127.0.0.1", 1);
    expect(res.allowed).toBe(true);
    expect(res.mode).toBe("in-memory");

    // Concurrency limit check
    const releases: Array<() => void> = [];
    for (let i = 0; i < 5; i++) {
      releases.push(acquireConcurrencySlot());
    }
    const blocked = await checkDistributedQuota("127.0.0.2", 1);
    expect(blocked.allowed).toBe(false);
    expect(blocked.reason).toBe("CONCURRENCY_LIMIT");
    releases.forEach((rel) => rel());
  });
});

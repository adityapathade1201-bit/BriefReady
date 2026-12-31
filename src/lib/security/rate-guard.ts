import { createHash } from "node:crypto";

const DEFAULT_WINDOW_MS = 60_000;
const DEFAULT_DAY_MS = 86_400_000;
const DEFAULT_CLIENT_LIMIT_PER_MIN = 12;
const DEFAULT_GLOBAL_LIMIT_PER_MIN = 60;
const DEFAULT_GLOBAL_LIMIT_PER_DAY = 500;
const DEFAULT_MAX_CONCURRENT = 5;
const MAX_TRACKED_KEYS = 500;
const REDIS_TIMEOUT_MS = 3000;

interface RateEntry {
  timestamps: number[];
}

const clientLog = new Map<string, RateEntry>();
let globalMinTimestamps: number[] = [];
let globalDayTimestamps: number[] = [];
let activeConcurrentRequests = 0;

export interface QuotaCheckResult {
  allowed: boolean;
  retryAfterSeconds: number;
  reason?:
    | "CLIENT_LIMIT"
    | "GLOBAL_QUOTA"
    | "GLOBAL_DAILY_QUOTA"
    | "CONCURRENCY_LIMIT"
    | "DISTRIBUTED_STORE_UNAVAILABLE";
  mode: "upstash-redis" | "in-memory";
}

function hashClientKey(rawClientKey: string): string {
  return createHash("sha256")
    .update(rawClientKey)
    .digest("hex")
    .slice(0, 16);
}

/**
 * Extracts a client identifier from trusted platform headers without exposing raw IPs.
 */
export function extractTrustedClientKey(request: Request): string {
  const vercelIp = request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  const realIp = request.headers.get("x-real-ip")?.trim();
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return vercelIp || realIp || forwarded || "local-client";
}

function getQuotaConfig() {
  return {
    clientPerMin:
      Number(process.env.RATE_LIMIT_CLIENT_PER_MIN) ||
      DEFAULT_CLIENT_LIMIT_PER_MIN,
    globalPerMin:
      Number(process.env.RATE_LIMIT_GLOBAL_PER_MIN) ||
      DEFAULT_GLOBAL_LIMIT_PER_MIN,
    globalPerDay:
      Number(process.env.RATE_LIMIT_GLOBAL_PER_DAY) ||
      DEFAULT_GLOBAL_LIMIT_PER_DAY,
    maxConcurrent:
      Number(process.env.MAX_CONCURRENT_AI_REQUESTS) || DEFAULT_MAX_CONCURRENT,
    redisUrl: process.env.UPSTASH_REDIS_REST_URL?.trim(),
    redisToken: process.env.UPSTASH_REDIS_REST_TOKEN?.trim(),
  };
}

async function runRedisPipeline(
  redisUrl: string,
  redisToken: string,
  commands: string[][]
): Promise<Array<{ result?: number }>> {
  const res = await fetch(`${redisUrl}/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${redisToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(commands),
    signal: AbortSignal.timeout(REDIS_TIMEOUT_MS),
  });

  if (!res.ok) {
    throw new Error(`Redis REST error: ${res.status}`);
  }

  return (await res.json()) as Array<{ result?: number }>;
}

/**
 * Checks per-client, global per-minute, global daily, and concurrency quotas.
 * Uses Upstash Redis REST atomic counters when configured, and falls back
 * gracefully to instance-local memory limits when Redis is absent or unreachable.
 */
export async function checkDistributedQuota(
  rawClientKey: string,
  providerUnits = 1,
  nowMs = Date.now()
): Promise<QuotaCheckResult> {
  const cfg = getQuotaConfig();
  const hashedKey = hashClientKey(rawClientKey);

  if (activeConcurrentRequests >= cfg.maxConcurrent) {
    return {
      allowed: false,
      retryAfterSeconds: 5,
      reason: "CONCURRENCY_LIMIT",
      mode: cfg.redisUrl && cfg.redisToken ? "upstash-redis" : "in-memory",
    };
  }

  if (cfg.redisUrl && cfg.redisToken) {
    try {
      const minuteBucket = Math.floor(nowMs / DEFAULT_WINDOW_MS);
      const dayBucket = Math.floor(nowMs / DEFAULT_DAY_MS);
      const clientRedisKey = `br:rl:c:${hashedKey}:${minuteBucket}`;
      const globalMinKey = `br:rl:gm:${minuteBucket}`;
      const globalDayKey = `br:rl:gd:${dayBucket}`;

      const results = await runRedisPipeline(cfg.redisUrl, cfg.redisToken, [
        ["INCRBY", clientRedisKey, String(providerUnits)],
        ["EXPIRE", clientRedisKey, "65", "NX"],
        ["INCRBY", globalMinKey, String(providerUnits)],
        ["EXPIRE", globalMinKey, "65", "NX"],
        ["INCRBY", globalDayKey, String(providerUnits)],
        ["EXPIRE", globalDayKey, "86460", "NX"],
      ]);

      const clientCount = Number(results?.[0]?.result ?? 0);
      const globalMinCount = Number(results?.[2]?.result ?? 0);
      const globalDayCount = Number(results?.[4]?.result ?? 0);

      if (globalDayCount > cfg.globalPerDay) {
        return {
          allowed: false,
          retryAfterSeconds: 3600,
          reason: "GLOBAL_DAILY_QUOTA",
          mode: "upstash-redis",
        };
      }

      if (globalMinCount > cfg.globalPerMin) {
        return {
          allowed: false,
          retryAfterSeconds: 60,
          reason: "GLOBAL_QUOTA",
          mode: "upstash-redis",
        };
      }

      if (clientCount > cfg.clientPerMin) {
        return {
          allowed: false,
          retryAfterSeconds: 60,
          reason: "CLIENT_LIMIT",
          mode: "upstash-redis",
        };
      }

      return {
        allowed: true,
        retryAfterSeconds: 0,
        mode: "upstash-redis",
      };
    } catch {
      // Do not silently fall back to unrestricted instance-local limits in production
      // or when distributed enforcement is explicitly required.
      if (
        process.env.VERCEL_ENV === "production" ||
        process.env.REQUIRE_DISTRIBUTED_RATE_LIMIT === "true"
      ) {
        return {
          allowed: false,
          retryAfterSeconds: 30,
          reason: "DISTRIBUTED_STORE_UNAVAILABLE",
          mode: "upstash-redis",
        };
      }
    }
  } else if (process.env.REQUIRE_DISTRIBUTED_RATE_LIMIT === "true") {
    return {
      allowed: false,
      retryAfterSeconds: 30,
      reason: "DISTRIBUTED_STORE_UNAVAILABLE",
      mode: "in-memory",
    };
  }

  const inMem = checkRateLimit(
    hashedKey,
    nowMs,
    cfg.clientPerMin,
    DEFAULT_WINDOW_MS,
    providerUnits,
    cfg.globalPerMin,
    cfg.globalPerDay
  );

  return {
    allowed: inMem.allowed,
    retryAfterSeconds: inMem.retryAfterSeconds,
    reason: inMem.reason,
    mode: "in-memory",
  };
}

export function acquireConcurrencySlot(): () => void {
  activeConcurrentRequests += 1;
  let released = false;
  return () => {
    if (!released) {
      released = true;
      activeConcurrentRequests = Math.max(0, activeConcurrentRequests - 1);
    }
  };
}

export function checkRateLimit(
  clientKey: string,
  nowMs = Date.now(),
  maxRequests = DEFAULT_CLIENT_LIMIT_PER_MIN,
  windowMs = DEFAULT_WINDOW_MS,
  providerUnits = 1,
  globalMax = DEFAULT_GLOBAL_LIMIT_PER_MIN,
  globalDayMax = DEFAULT_GLOBAL_LIMIT_PER_DAY
): {
  allowed: boolean;
  retryAfterSeconds: number;
  reason?: "CLIENT_LIMIT" | "GLOBAL_QUOTA" | "GLOBAL_DAILY_QUOTA";
} {
  if (clientLog.size > MAX_TRACKED_KEYS) {
    clientLog.clear();
  }

  const minCutoff = nowMs - windowMs;
  const dayCutoff = nowMs - DEFAULT_DAY_MS;
  globalMinTimestamps = globalMinTimestamps.filter((ts) => ts > minCutoff);
  globalDayTimestamps = globalDayTimestamps.filter((ts) => ts > dayCutoff);

  if (globalDayTimestamps.length + providerUnits > globalDayMax) {
    return {
      allowed: false,
      retryAfterSeconds: 3600,
      reason: "GLOBAL_DAILY_QUOTA",
    };
  }

  if (globalMinTimestamps.length + providerUnits > globalMax) {
    const oldestGlobal = globalMinTimestamps[0] ?? nowMs;
    return {
      allowed: false,
      retryAfterSeconds: Math.max(
        1,
        Math.ceil((oldestGlobal + windowMs - nowMs) / 1000)
      ),
      reason: "GLOBAL_QUOTA",
    };
  }

  const entry = clientLog.get(clientKey) ?? { timestamps: [] };
  const recent = entry.timestamps.filter((ts) => ts > minCutoff);

  if (recent.length + providerUnits > maxRequests) {
    const oldest = recent[0] ?? nowMs;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + windowMs - nowMs) / 1000)
    );
    clientLog.set(clientKey, { timestamps: recent });
    return { allowed: false, retryAfterSeconds, reason: "CLIENT_LIMIT" };
  }

  for (let i = 0; i < providerUnits; i++) {
    recent.push(nowMs);
    globalMinTimestamps.push(nowMs);
    globalDayTimestamps.push(nowMs);
  }
  clientLog.set(clientKey, { timestamps: recent });
  return { allowed: true, retryAfterSeconds: 0 };
}

export function resetRateLimitForTests(): void {
  clientLog.clear();
  globalMinTimestamps = [];
  globalDayTimestamps = [];
  activeConcurrentRequests = 0;
}

import { createHash } from "node:crypto";

const DEFAULT_WINDOW_MS = 60_000;
const DEFAULT_CLIENT_LIMIT_PER_MIN = 12;
const DEFAULT_GLOBAL_LIMIT_PER_MIN = 60;
const DEFAULT_MAX_CONCURRENT = 5;
const MAX_TRACKED_KEYS = 500;

interface RateEntry {
  timestamps: number[];
}

const clientLog = new Map<string, RateEntry>();
let globalTimestamps: number[] = [];
let activeConcurrentRequests = 0;

export interface QuotaCheckResult {
  allowed: boolean;
  retryAfterSeconds: number;
  reason?: "CLIENT_LIMIT" | "GLOBAL_QUOTA" | "CONCURRENCY_LIMIT";
  mode: "upstash-redis" | "in-memory";
}

function hashClientKey(rawClientKey: string): string {
  return createHash("sha256")
    .update(rawClientKey)
    .digest("hex")
    .slice(0, 16);
}

function getQuotaConfig() {
  return {
    clientPerMin:
      Number(process.env.RATE_LIMIT_CLIENT_PER_MIN) ||
      DEFAULT_CLIENT_LIMIT_PER_MIN,
    globalPerMin:
      Number(process.env.RATE_LIMIT_GLOBAL_PER_MIN) ||
      DEFAULT_GLOBAL_LIMIT_PER_MIN,
    maxConcurrent:
      Number(process.env.MAX_CONCURRENT_AI_REQUESTS) || DEFAULT_MAX_CONCURRENT,
    redisUrl: process.env.UPSTASH_REDIS_REST_URL?.trim(),
    redisToken: process.env.UPSTASH_REDIS_REST_TOKEN?.trim(),
  };
}

async function incrementRedisCounter(
  redisUrl: string,
  redisToken: string,
  key: string,
  cost: number,
  ttlSeconds: number
): Promise<number> {
  const res = await fetch(`${redisUrl}/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${redisToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify([
      ["INCRBY", key, String(cost)],
      ["EXPIRE", key, String(ttlSeconds), "NX"],
    ]),
  });

  if (!res.ok) {
    throw new Error(`Redis REST error: ${res.status}`);
  }

  const data = (await res.json()) as Array<{ result?: number }>;
  const count = Number(data?.[0]?.result ?? 0);
  return count;
}

/**
 * Checks per-client and global provider-unit quota.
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
      const clientRedisKey = `br:rl:c:${hashedKey}:${minuteBucket}`;
      const globalRedisKey = `br:rl:g:${minuteBucket}`;

      const [clientCount, globalCount] = await Promise.all([
        incrementRedisCounter(
          cfg.redisUrl,
          cfg.redisToken,
          clientRedisKey,
          providerUnits,
          65
        ),
        incrementRedisCounter(
          cfg.redisUrl,
          cfg.redisToken,
          globalRedisKey,
          providerUnits,
          65
        ),
      ]);

      if (globalCount > cfg.globalPerMin) {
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
      // Fall back gracefully to in-memory protection if Redis is unreachable
    }
  }

  const inMem = checkRateLimit(
    hashedKey,
    nowMs,
    cfg.clientPerMin,
    DEFAULT_WINDOW_MS,
    providerUnits,
    cfg.globalPerMin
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
  globalMax = DEFAULT_GLOBAL_LIMIT_PER_MIN
): {
  allowed: boolean;
  retryAfterSeconds: number;
  reason?: "CLIENT_LIMIT" | "GLOBAL_QUOTA";
} {
  if (clientLog.size > MAX_TRACKED_KEYS) {
    clientLog.clear();
  }

  const cutoff = nowMs - windowMs;
  globalTimestamps = globalTimestamps.filter((ts) => ts > cutoff);

  if (globalTimestamps.length + providerUnits > globalMax) {
    const oldestGlobal = globalTimestamps[0] ?? nowMs;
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
  const recent = entry.timestamps.filter((ts) => ts > cutoff);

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
    globalTimestamps.push(nowMs);
  }
  clientLog.set(clientKey, { timestamps: recent });
  return { allowed: true, retryAfterSeconds: 0 };
}

export function resetRateLimitForTests(): void {
  clientLog.clear();
  globalTimestamps = [];
  activeConcurrentRequests = 0;
}

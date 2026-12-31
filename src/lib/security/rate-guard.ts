import { createHash, randomUUID } from "node:crypto";

const DEFAULT_WINDOW_MS = 60_000;
const DEFAULT_DAY_MS = 86_400_000;
const DEFAULT_CLIENT_LIMIT_PER_MIN = 12;
const DEFAULT_GLOBAL_LIMIT_PER_MIN = 60;
const DEFAULT_GLOBAL_LIMIT_PER_DAY = 500;
const DEFAULT_MAX_CONCURRENT = 5;
const DEFAULT_LEASE_TTL_MS = 35_000;
const MAX_TRACKED_KEYS = 500;
const REDIS_TIMEOUT_MS = 3000;
const LEASES_REDIS_KEY = "br:rl:leases";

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
  leaseId?: string;
  release?: () => Promise<void>;
}

function parsePositiveBoundedInt(
  raw: string | undefined,
  fallback: number,
  min: number,
  max: number
): number {
  if (!raw || raw.trim() === "") return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new Error(`Invalid rate-limit configuration value: ${raw}`);
  }
  return n;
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
  const vercelIp = request.headers
    .get("x-vercel-forwarded-for")
    ?.split(",")[0]
    ?.trim();
  const realIp = request.headers.get("x-real-ip")?.trim();
  const forwarded = request.headers
    .get("x-forwarded-for")
    ?.split(",")[0]
    ?.trim();
  const raw = vercelIp || realIp || forwarded || "local-dev-client";
  return hashClientKey(raw);
}

export function getQuotaConfig() {
  return {
    clientPerMin: parsePositiveBoundedInt(
      process.env.RATE_LIMIT_CLIENT_PER_MIN,
      DEFAULT_CLIENT_LIMIT_PER_MIN,
      1,
      1000
    ),
    globalPerMin: parsePositiveBoundedInt(
      process.env.RATE_LIMIT_GLOBAL_PER_MIN,
      DEFAULT_GLOBAL_LIMIT_PER_MIN,
      1,
      10_000
    ),
    globalPerDay: parsePositiveBoundedInt(
      process.env.RATE_LIMIT_GLOBAL_PER_DAY,
      DEFAULT_GLOBAL_LIMIT_PER_DAY,
      1,
      100_000
    ),
    maxConcurrent: parsePositiveBoundedInt(
      process.env.RATE_LIMIT_MAX_CONCURRENT,
      DEFAULT_MAX_CONCURRENT,
      1,
      100
    ),
    redisUrl: process.env.UPSTASH_REDIS_REST_URL?.trim() || "",
    redisToken: process.env.UPSTASH_REDIS_REST_TOKEN?.trim() || "",
  };
}

/**
 * Atomic check-and-reserve Lua script for Upstash Redis:
 * KEYS: [clientKey, globalMinKey, globalDayKey, leasesKey]
 * ARGV: [units, clientLimit, globalMinLimit, globalDayLimit, maxConcurrent, nowMs, leaseExpireAtMs, leaseId]
 * Returns: [allowed (1|0), reasonCode (0=ok, 1=day, 2=globalMin, 3=client, 4=concurrency)]
 */
const ATOMIC_RESERVE_LUA = `
local clientKey = KEYS[1]
local globalMinKey = KEYS[2]
local globalDayKey = KEYS[3]
local leasesKey = KEYS[4]

local units = tonumber(ARGV[1])
local clientLimit = tonumber(ARGV[2])
local globalMinLimit = tonumber(ARGV[3])
local globalDayLimit = tonumber(ARGV[4])
local maxConcurrent = tonumber(ARGV[5])
local nowMs = tonumber(ARGV[6])
local leaseExpireAtMs = tonumber(ARGV[7])
local leaseId = ARGV[8]

redis.call("ZREMRANGEBYSCORE", leasesKey, "-inf", nowMs)
local activeLeases = tonumber(redis.call("ZCARD", leasesKey) or 0)
if activeLeases >= maxConcurrent then
  return {0, 4}
end

local globalDay = tonumber(redis.call("GET", globalDayKey) or "0")
if globalDay + units > globalDayLimit then
  return {0, 1}
end

local globalMin = tonumber(redis.call("GET", globalMinKey) or "0")
if globalMin + units > globalMinLimit then
  return {0, 2}
end

local clientCount = tonumber(redis.call("GET", clientKey) or "0")
if clientCount + units > clientLimit then
  return {0, 3}
end

redis.call("INCRBY", clientKey, units)
redis.call("EXPIRE", clientKey, 65, "NX")
redis.call("INCRBY", globalMinKey, units)
redis.call("EXPIRE", globalMinKey, 65, "NX")
redis.call("INCRBY", globalDayKey, units)
redis.call("EXPIRE", globalDayKey, 86460, "NX")
redis.call("ZADD", leasesKey, leaseExpireAtMs, leaseId)

return {1, 0}
`;

async function runRedisCommand(
  redisUrl: string,
  redisToken: string,
  command: (string | number)[]
): Promise<{ result?: unknown; error?: string }> {
  const res = await fetch(redisUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${redisToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(command),
    signal: AbortSignal.timeout(REDIS_TIMEOUT_MS),
  });

  if (!res.ok) {
    throw new Error(`Redis REST error: ${res.status}`);
  }

  const body = (await res.json()) as { result?: unknown; error?: string };
  if (body && typeof body.error === "string" && body.error.length > 0) {
    throw new Error(`Redis command error: ${body.error}`);
  }
  return body;
}

function isDistributedRequired(): boolean {
  return (
    process.env.VERCEL_ENV === "production" ||
    process.env.REQUIRE_DISTRIBUTED_RATE_LIMIT === "true"
  );
}

/**
 * Atomically checks and reserves per-client, global per-minute, global daily,
 * and distributed concurrency leases using Upstash Redis Lua EVAL, failing closed
 * in production when Redis is missing, unreachable, or malformed.
 */
export async function checkDistributedQuota(
  rawClientKey: string,
  providerUnits = 1,
  nowMs = Date.now(),
  requestId: string = randomUUID()
): Promise<QuotaCheckResult> {
  let cfg: ReturnType<typeof getQuotaConfig>;
  try {
    cfg = getQuotaConfig();
  } catch {
    return {
      allowed: false,
      retryAfterSeconds: 30,
      reason: "DISTRIBUTED_STORE_UNAVAILABLE",
      mode: isDistributedRequired() ? "upstash-redis" : "in-memory",
    };
  }

  const hashedKey = hashClientKey(rawClientKey);

  if (cfg.redisUrl && cfg.redisToken) {
    try {
      const minuteBucket = Math.floor(nowMs / DEFAULT_WINDOW_MS);
      const dayBucket = Math.floor(nowMs / DEFAULT_DAY_MS);
      const clientRedisKey = `br:rl:c:${hashedKey}:${minuteBucket}`;
      const globalMinKey = `br:rl:gm:${minuteBucket}`;
      const globalDayKey = `br:rl:gd:${dayBucket}`;
      const leaseId = `${requestId}:${randomUUID().slice(0, 8)}`;
      const leaseExpireAtMs = nowMs + DEFAULT_LEASE_TTL_MS;

      const evalReply = await runRedisCommand(cfg.redisUrl, cfg.redisToken, [
        "EVAL",
        ATOMIC_RESERVE_LUA,
        4,
        clientRedisKey,
        globalMinKey,
        globalDayKey,
        LEASES_REDIS_KEY,
        providerUnits,
        cfg.clientPerMin,
        cfg.globalPerMin,
        cfg.globalPerDay,
        cfg.maxConcurrent,
        nowMs,
        leaseExpireAtMs,
        leaseId,
      ]);

      if (!Array.isArray(evalReply.result) || evalReply.result.length < 2) {
        throw new Error("Malformed Redis EVAL reply.");
      }

      const allowed = Number(evalReply.result[0]) === 1;
      const reasonCode = Number(evalReply.result[1]);

      if (!allowed) {
        if (reasonCode === 4) {
          return {
            allowed: false,
            retryAfterSeconds: 5,
            reason: "CONCURRENCY_LIMIT",
            mode: "upstash-redis",
          };
        }
        if (reasonCode === 1) {
          return {
            allowed: false,
            retryAfterSeconds: 3600,
            reason: "GLOBAL_DAILY_QUOTA",
            mode: "upstash-redis",
          };
        }
        if (reasonCode === 2) {
          return {
            allowed: false,
            retryAfterSeconds: 60,
            reason: "GLOBAL_QUOTA",
            mode: "upstash-redis",
          };
        }
        return {
          allowed: false,
          retryAfterSeconds: 60,
          reason: "CLIENT_LIMIT",
          mode: "upstash-redis",
        };
      }

      let released = false;
      const release = async () => {
        if (released) return;
        released = true;
        try {
          await runRedisCommand(cfg.redisUrl, cfg.redisToken, [
            "ZREM",
            LEASES_REDIS_KEY,
            leaseId,
          ]);
        } catch {
          // Lease still expires automatically via ZREMRANGEBYSCORE at leaseExpireAtMs
        }
      };

      return {
        allowed: true,
        retryAfterSeconds: 0,
        mode: "upstash-redis",
        leaseId,
        release,
      };
    } catch {
      if (isDistributedRequired()) {
        return {
          allowed: false,
          retryAfterSeconds: 30,
          reason: "DISTRIBUTED_STORE_UNAVAILABLE",
          mode: "upstash-redis",
        };
      }
    }
  } else if (isDistributedRequired()) {
    return {
      allowed: false,
      retryAfterSeconds: 30,
      reason: "DISTRIBUTED_STORE_UNAVAILABLE",
      mode: "upstash-redis",
    };
  }

  // Local development in-memory fallback
  if (activeConcurrentRequests >= cfg.maxConcurrent) {
    return {
      allowed: false,
      retryAfterSeconds: 5,
      reason: "CONCURRENCY_LIMIT",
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

  if (!inMem.allowed) {
    return {
      allowed: false,
      retryAfterSeconds: inMem.retryAfterSeconds,
      reason: inMem.reason,
      mode: "in-memory",
    };
  }

  const releaseLocal = acquireConcurrencySlot();
  return {
    allowed: true,
    retryAfterSeconds: 0,
    mode: "in-memory",
    release: async () => {
      releaseLocal();
    },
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
    return {
      allowed: false,
      retryAfterSeconds,
      reason: "CLIENT_LIMIT",
    };
  }

  for (let i = 0; i < providerUnits; i++) {
    recent.push(nowMs);
    globalMinTimestamps.push(nowMs);
    globalDayTimestamps.push(nowMs);
  }
  clientLog.set(clientKey, { timestamps: recent });

  return {
    allowed: true,
    retryAfterSeconds: 0,
  };
}

export function resetRateLimitForTests(): void {
  clientLog.clear();
  globalMinTimestamps = [];
  globalDayTimestamps = [];
  activeConcurrentRequests = 0;
}

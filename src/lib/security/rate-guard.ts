const DEFAULT_WINDOW_MS = 60_000;
const DEFAULT_MAX_REQUESTS = 20;
const MAX_TRACKED_KEYS = 500;

interface RateEntry {
  timestamps: number[];
}

const requestLog = new Map<string, RateEntry>();

export function checkRateLimit(
  clientKey: string,
  nowMs = Date.now(),
  maxRequests = DEFAULT_MAX_REQUESTS,
  windowMs = DEFAULT_WINDOW_MS
): { allowed: boolean; retryAfterSeconds: number } {
  if (requestLog.size > MAX_TRACKED_KEYS) {
    requestLog.clear();
  }

  const cutoff = nowMs - windowMs;
  const entry = requestLog.get(clientKey) ?? { timestamps: [] };
  const recent = entry.timestamps.filter((ts) => ts > cutoff);

  if (recent.length >= maxRequests) {
    const oldest = recent[0] ?? nowMs;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + windowMs - nowMs) / 1000)
    );
    requestLog.set(clientKey, { timestamps: recent });
    return { allowed: false, retryAfterSeconds };
  }

  recent.push(nowMs);
  requestLog.set(clientKey, { timestamps: recent });
  return { allowed: true, retryAfterSeconds: 0 };
}

export function resetRateLimitForTests(): void {
  requestLog.clear();
}

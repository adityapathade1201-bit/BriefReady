# Live Upstash Redis Integration Verification (Phase 10C)

- **Database**: `briefready-redis` (Upstash Free Tier, TLS enabled, AWS Mumbai `ap-south-1`)
- **Isolation**: Executed in a unique, short-lived test namespace (`br:p10c_test:<timestamp>`); production quota keys (`br:rl:*`) were never read, mutated, or deleted.

## 1. Live Redis Integration Results

### A. Actual Production `checkDistributedQuota` + `ATOMIC_RESERVE_LUA` Verification
Executed directly against `@/lib/security/rate-guard` using an isolated future time bucket (`+365 days`) and unique test client key so production quota counters (`br:rl:c:*`, `br:rl:gm:*`, `br:rl:gd:*`) were never mutated. **Scope Note**: `LEASES_REDIS_KEY` (`br:rl:leases`) is hardcoded in `rate-guard.ts`, so this test temporarily added and `ZREM`-ed its own unique `leaseId` entries in the shared `br:rl:leases` ZSET; it was not repeated after Phase 10C.

| Check | Result | Observed Output |
|---|---|---|
| Allowed reservation (`4` units) | PASS | `allowed: true`, `mode: "upstash-redis"`, `hasLease: true` |
| Rejected per-client reservation (`4 + 4 > 6`) | PASS | `allowed: false`, `reason: "CLIENT_LIMIT"`, `mode: "upstash-redis"` |
| Competing concurrent requests (`Promise.all`, `maxConcurrent=2`) | PASS | `allowedCount: 1`; 1 admitted, 1 rejected with `CONCURRENCY_LIMIT` |
| Idempotent `release()` + cleanup | PASS | Double `release()` succeeded without error; future-dated keys deleted |

### B. Isolated Namespace Primitive Verification (`br:p10c_test:<timestamp>`)

| Check | Result | Observed Output |
|---|---|---|
| Connectivity (`PING`) | PASS | `"PONG"` |
| Atomic Lua reservation (`EVAL`) | PASS | `[1, 0]` |
| Rejected request does NOT increment shared quota | PASS | Reply `[0, 3]` (`CLIENT_LIMIT`); `clientCountAfter: "4"`, `globalMinAfter: "4"` (unchanged) |
| Competing concurrent requests for last lease | PASS | `Promise.all` (2 callers, 1 slot left): `compA: [1, 0]`, `compB: [0, 4]` (`CONCURRENCY_LIMIT`), `allowedCount: 1` |
| Idempotent `ZREM` lease release | PASS | `firstZrem: 1`, `secondZrem: 0`, `zcardAfter: 0` |
| Expired lease pruning (`ZREMRANGEBYSCORE`) | PASS | Expired lease pruned automatically; new caller admitted `[1, 0]` |
| Global daily quota enforcement | PASS | Reply `[0, 1]` (`GLOBAL_DAILY_QUOTA`); `globalDayAfter: "7"` (unchanged) |
| Isolated namespace cleanup (`DEL`) | PASS | `cleanupDone: true` |

## 2. Mocked Failure-Mode & Ingress Tests (`tests/unit/phase10b-reliability-hardening.test.ts`)

Because destructive outages cannot be induced on the live Upstash instance, the following error-handling paths are verified via controlled `fetch` mocks:
- Missing Redis credentials in `VERCEL_ENV === "production"` -> HTTP `503 DISTRIBUTED_STORE_UNAVAILABLE`.
- Command-level Redis error / malformed `EVAL` reply in production -> `DISTRIBUTED_STORE_UNAVAILABLE`.
- Invalid requests (`400` empty/malformed, `413` oversized, `415` non-JSON) execute before `checkDistributedQuota` and consume `0` AI quota units.

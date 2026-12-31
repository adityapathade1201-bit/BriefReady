# Distributed Quota & Concurrency Architecture

## 1. Request Ingress Order

Both `POST /api/analyze` and `POST /api/clarify` enforce the following strict order:

1. `Content-Type: application/json` check (`415`)
2. Streaming byte-limit check via `readJsonBodyWithLimit` (`413` if exceeded even without `Content-Length`)
3. `JSON.parse` (`400`)
4. Full schema & input-length validation (`400` / `413`)
5. **Atomic Distributed Quota & Concurrency Reservation** (`429` or `503` on failure)
6. Bounded Gemini execution with shared overall deadline (`deadlineAt`)
7. Idempotent `ZREM` lease release in `finally`

## 2. Atomic Redis Lua Script (`ATOMIC_RESERVE_LUA`)

Upstash Redis REST `EVAL` executes atomically on the server:
- Prunes expired leases in `br:rl:leases` (`ZREMRANGEBYSCORE leasesKey -inf nowMs`).
- Checks `ZCARD(leasesKey) < maxConcurrent`.
- Checks `globalDay + units <= globalPerDay`, `globalMin + units <= globalPerMin`, and `clientCount + units <= clientPerMin`.
- **Only if all 4 checks pass** does it execute `INCRBY` + `EXPIRE ... NX` on the 3 quota keys and `ZADD` on `br:rl:leases`.
- Rejected traffic never increments shared global or client AI budgets.

## 3. Production Fail-Closed Guarantee

When `VERCEL_ENV === "production"` or `REQUIRE_DISTRIBUTED_RATE_LIMIT === "true"`, missing credentials, invalid `RATE_LIMIT_*` values, unreachable Redis, or malformed Redis replies return HTTP `503` with error code `DISTRIBUTED_STORE_UNAVAILABLE` rather than falling back to instance-local memory.

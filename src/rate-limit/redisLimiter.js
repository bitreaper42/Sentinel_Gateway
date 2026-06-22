import redis from "../db/redis.js";

/**
 * Checks if a request identifier has exceeded its rate limit.
 * @param {string} identifier - Unique ID (like IP address, userId, or API key)
 * @param {number} limit - Max requests allowed in the window
 * @param {number} windowMs - Time window size in milliseconds (e.g., 60000 for 1 minute)
 * @returns {Promise<{ allowed: boolean, count: number }>}
 */

export async function isRateLimited(identifier, limit, windowMs) {
    const key = `rate_limit:$(identifier)`;
    const now = Date.now();
    const windowStart = now - windowMs;

    // queue commands for atomic execution
    const pipeline = redis.multi();
    // 1. Remove timestamps older than the sliding window start
    pipeline.zremrangebyscore(key, 0, windowStart);
    // 2. Count the remaining requests in the current window
    pipeline.zcard(key);
    // 3. Add the current request timestamp to the set
    pipeline.zadd(key, now, now);
    // 4. Set key expiration so inactive users don't consume Redis memory forever
    pipeline.pexpire(key, windowMs);
    // Execute the transaction
    // results is an array of [error, result] for each command
    const results = await pipeline.exec();

    const requestCount = results[1][1];
    if (requestCount >= limit) {
        // If they are rate-limited, remove the timestamp we just added so blocked requests don't consume quota
        await redis.zrem(key, now);
        return { allowed: false, count: requestCount };
    }
    return { allowed: true, count: requestCount + 1 };
}

/**
 * Checks multiple rate limit layers atomically.
 * @param {Array<{identifier: string, limit: number, windowMs: number}>} checks
 * @returns {Promise<{ allowed: boolean, counts: number[], violatedChecks: string[] }>}
 */
export async function checkMultiLimits(checks) {
    const now = Date.now();
    const pipeline = redis.multi();
    // Queue commands for all checks in a single pipeline
    checks.forEach((check) => {
        const key = `rate_limit:${check.identifier}`;
        const windowStart = now - check.windowMs;

        pipeline.zremrangebyscore(key, 0, windowStart);
        pipeline.zcard(key);
        pipeline.zadd(key, now, now);
        pipeline.pexpire(key, check.windowMs);
    });
    const results = await pipeline.exec();

    let allowed = true;
    const violatedChecks = [];
    const counts = [];
    // Evaluate results. For check i, ZCARD output is at index results[i * 4 + 1][1]
    checks.forEach((check, i) => {
        const count = results[i * 4 + 1][1];
        counts.push(count);

        if (count >= check.limit) {
            allowed = false;
            violatedChecks.push(check.identifier);
        }
    });
    // Rollback timestamps if any layer was blocked
    if (!allowed) {
        const rollbackPipeline = redis.multi();
        checks.forEach((check) => {
            rollbackPipeline.zrem(`rate_limit:${check.identifier}`, now);
        });
        await rollbackPipeline.exec();

        return { allowed: false, counts, violatedChecks };
    }
    return { allowed: true, counts };
}

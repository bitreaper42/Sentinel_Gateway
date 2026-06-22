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

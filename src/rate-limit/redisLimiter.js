import redis from '../db/redis.js';

export async function isRateLimited(identifier, limit, windowMs) {
    const key = `rate_limit:${identifier}`;
    const now = Date.now();
    const windowStart = now - windowMs;

    const pipeline = redis.multi();
    pipeline.zremrangebyscore(key, 0, windowStart);
    pipeline.zcard(key);
    pipeline.zadd(key, now, now);
    pipeline.pexpire(key, windowMs);

    const results = await pipeline.exec();
    const requestCount = results[1][1];

    if (requestCount >= limit) {
        await redis.zrem(key, now);
        return { allowed: false, count: requestCount };
    }

    return { allowed: true, count: requestCount + 1 };
}

import { checkMultiLimits } from "./redisLimiter.js";

/**
 * Two-Stage Rate Limiter middleware.
 * Can be configured as a pre-auth IP limiter or a post-auth User/Org limiter.
 * @param {object} options
 * @param {'ip' | 'auth'} options.type - The stage type
 * @param {number} [options.limit] - Limit for single-layer checks (e.g., IP limit)
 * @param {number} [options.userLimit] - Limit for individual authenticated users
 * @param {number} [options.orgLimit] - Limit for organization pooled quota
 * @param {number} options.windowMs - Time window in milliseconds
 */
export default function rateLimiter(options = {}) {
    const { type, limit, userLimit, orgLimit, windowMs } = options;

    return async (req, res, next) => {
        const ip = req.ip || req.headers["x-forwarded-for"] || "127.0.0.1";
        const checks = [];

        if (type === "ip") {
            // Stage 1: IP Rate Limiting (Pre-Auth)
            checks.push({
                identifier: `ip:${ip}`,
                limit: limit || 15,
                windowMs,
            });
        } else if (type === "auth") {
            // Stage 2: Authenticated Rate Limiting (Post-Auth)
            if (req.authType === "jwt" && req.user) {
                const userId = req.user.userId;
                const orgId = req.user.orgId;

                checks.push({
                    identifier: `user:${userId}`,
                    limit: userLimit || 5,
                    windowMs,
                });
                if (orgId && orgLimit) {
                    checks.push({
                        identifier: `org:${orgId}`,
                        limit: orgLimit,
                        windowMs,
                    });
                }
            } else if (req.authType === "api_key" && req.client) {
                const clientName = req.client.client_name;
                const orgId = req.client.organization_id;

                checks.push({
                    identifier: `apikey:${clientName}`,
                    limit: userLimit || 5,
                    windowMs,
                });
                if (orgId && orgLimit) {
                    checks.push({
                        identifier: `org:${orgId}`,
                        limit: orgLimit,
                        windowMs,
                    });
                }
            } else {
                // Fallback to IP limit if somehow unauthenticated requests reach post-auth
                checks.push({
                    identifier: `ip:${ip}`,
                    limit: userLimit || 5,
                    windowMs,
                });
            }
        }

        try {
            const { allowed, counts, violatedChecks } =
                await checkMultiLimits(checks);

            // Set rate limit response headers based on the primary check
            const primaryLimit = checks[0].limit;
            const primaryCount = counts[0];
            res.setHeader("X-RateLimit-Limit", primaryLimit);
            res.setHeader(
                "X-RateLimit-Remaining",
                Math.max(0, primaryLimit - primaryCount),
            );

            if (!allowed) {
                const cleanViolated = violatedChecks.map((c) =>
                    c.split(":")[0].toUpperCase(),
                );
                return res.status(429).json({
                    error: "Too Many Requests",
                    message: "Rate limit quotas exceeded.",
                    violated_policies: cleanViolated,
                });
            }

            next();
        } catch (error) {
            console.error(`Rate limiter (${type}) middleware error:`, error);
            next(); // Fail-open
        }
    };
}

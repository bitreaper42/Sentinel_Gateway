import redis from "../db/redis.js";

export default async function ipFilter(req, res, next) {
    const clientIp = req.ip || req.headers["x-forwarded-for"];

    try {
        // Query Redis set 'ip_blacklist'
        const isBlacklisted = await redis.sismember("ip_blacklist", clientIp);

        if (isBlacklisted) {
            return res.status(403).json({
                error: "Forbidden",
                message: "Access Denied: Your IP address has been blacklisted.",
            });
        }

        next();
    } catch (err) {
        console.error("IP Filter error:", err);
        // Fail-open
        next();
    }
}

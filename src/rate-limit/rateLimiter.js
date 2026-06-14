import { isRateLimited } from './redisLimiter.js';

export default function rateLimiter(limit, windowMs) {
    return async (req, res, next) => {
        const identifier = req.ip || req.headers['x-forwarded-for'] || '127.0.0.1';
        
        try {
            const { allowed, count } = await isRateLimited(identifier, limit, windowMs);
            
            res.setHeader('X-RateLimit-Limit', limit);
            res.setHeader('X-RateLimit-Remaining', Math.max(0, limit - count));
            
            if (!allowed) {
                return res.status(429).json({
                    error: 'Too Many Requests',
                    message: `Rate limit of ${limit} requests per ${windowMs / 1000} seconds exceeded.`
                });
            }
            
            next();
        } catch (error) {
            console.error('Rate limiter middleware error:', error);
            next();
        }
    };
}

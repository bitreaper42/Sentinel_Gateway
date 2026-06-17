import pool from "../db/postgres.js";
import redis from "../db/redis.js";

import crypto from "crypto";

/**
 * Creates a SHA-256 hash of an API key.
 */
export function hashApiKey(key) {
    return crypto.createHash("sha256").update(key).digest("hex");
}

/**
 * Validates an API key against cache and database.
 * @param {string} apiKey - The raw API key
 * @returns {Promise<object|null>} Metadata if valid, or null if invalid/expired
 */
export async function validateApiKey(apiKey) {
    const hashedKey = hashApiKey(apiKey);
    const cacheKey = `api_key:${hashedKey}`;

    // Redis check
    const cachedData = await redis.hgetall(cacheKey);
    if (Object.keys(cachedData).length > 0) {
        console.log("API Key cache HIT (Redis)");
        return cachedData;
    }

    // Postgres check
    console.log("API key cache MISS. Checking DB...");
    const query = `
        SELECT client_name, role, organization_id, status, expires_at
        FROM api_keys
        WHERE key_hash = $1
        LIMIT 1;
    `;
    const result = await pool.query(query, [hashedKey]);

    if (result.rows.length === 0) {
        return null; // Key does not exist
    }

    const record = result.rows[0];

    // Check status & expiration
    if (record.status !== "active") return null;
    if (record.expires_at && new Date(record.expires_at) < new Date())
        return null;

    const metadata = {
        client_name: record.client_name,
        role: record.role,
        organization_id: record.organization_id || "",
    };

    await redis.hset(cacheKey, metadata);
    await redis.expire(cacheKey, 300);

    return metadata;
}

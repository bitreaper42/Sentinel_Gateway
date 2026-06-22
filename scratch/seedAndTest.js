import pool from "../src/db/postgres.js";
import { hashApiKey } from "../src/auth/apiKey.js";

import jwt from "jsonwebtoken";
import fs from "fs";
import path from "path";

async function run() {
    console.log("Seeding test data...");

    // 1. Create table (if not exists)
    await pool.query(`
        CREATE TABLE IF NOT EXISTS api_keys (
            id SERIAL PRIMARY KEY,
            key_hash VARCHAR(64) UNIQUE NOT NULL,
            client_name VARCHAR(100) NOT NULL,
            role VARCHAR(50) DEFAULT 'api-consumer',
            organization_id VARCHAR(100),
            status VARCHAR(20) DEFAULT 'active',
            expires_at TIMESTAMP WITH TIME ZONE,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
    `);

    // 2. Insert a test API key
    // 2. Insert test API keys
    const keysToSeed = [
        {
            raw: "sentinel_test_key_123456",
            name: "Acme Corp",
            role: "api-consumer",
            org: "org_acme_01",
        },
        {
            raw: "sentinel_test_key_second",
            name: "Beta Corp",
            role: "api-consumer",
            org: "org_acme_01",
        },
    ];

    for (const keyInfo of keysToSeed) {
        const hashed = hashApiKey(keyInfo.raw);
        // Clean up old seeds first
        await pool.query("DELETE FROM api_keys WHERE key_hash = $1", [hashed]);

        await pool.query(
            `
            INSERT INTO api_keys (key_hash, client_name, role, organization_id)
            VALUES ($1, $2, $3, $4)
        `,
            [hashed, keyInfo.name, keyInfo.role, keyInfo.org],
        );
    }

    console.log(`\n✅ Database seeded!`);
    console.log(`   Key 1 (Acme Corp): sentinel_test_key_123456`);
    console.log(`   Key 2 (Beta Corp): sentinel_test_key_second`);

    // 3. Generate a signed JWT using the private RSA key
    const privateKey = fs.readFileSync(
        path.resolve("keys/private.pem"),
        "utf8",
    );
    const token = jwt.sign(
        { userId: "usr_1001", role: "admin", orgId: "org_internal" },
        privateKey,
        { algorithm: "RS256", expiresIn: "1h" },
    );

    console.log(`\n✅ Signed JWT generated:\nBearer ${token}\n`);
    process.exit(0);
}

run().catch((err) => {
    console.error(err);
    process.exit(1);
});

import jwt from "jsonwebtoken";
import fs from "fs";
import path from "path";

let publicKey;

try {
    const keyPath = path.resolve("keys/public.pem");
    publicKey = fs.readFileSync(keyPath, "utf-8");
} catch (err) {
    console.log(
        "CRITICAL: Public key file (keys/public.pem) not found. JWT verification will fail.",
    );
}

/**
 * Verifies a JWT signature using the public RSA key.
 * @param {string} token - The JWT string
 * @returns {object} The decoded token payload
 */

export function verifyToken(token) {
    if (!publicKey) {
        throw new Error("Public cryptographic key not loaded on Gateway.");
    }
    return jwt.verify(token, publicKey, { algorithms: ["RS256"] });
}

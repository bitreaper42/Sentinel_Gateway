import { verifyToken } from "./jwt.js";
import { validateApiKey } from "./apiKey.js";
import routes from "../config/routes.js";

async function authenticate(req, res, next) {
    // Bypass auth for public paths
    const isPublic = routes.publicPaths.some(
        (path) => req.path === path || req.path.startsWith(path + "/"),
    );
    if (isPublic) {
        console.log("public path encountered!!");

        req.authType = "public"; // marker for donwstream
        return next();
    }

    const authHeader = req.headers.authorization;
    const apiKey = req.headers["x-api-key"];

    if (!authHeader && !apiKey) {
        return res.status(401).json({
            error: "Authentication required",
        });
    }

    if (authHeader) {
        const parts = authHeader.split(" ");

        if (parts.length !== 2 || parts[0].toLowerCase() !== "bearer") {
            return res.status(401).json({
                error: "Invalid Authorization header format",
            });
        }

        const token = parts[1];

        try {
            const decoded = verifyToken(token);
            req.authType = "jwt";
            req.user = decoded;
            return next();
        } catch (err) {
            return res.status(401).json({
                error: "Invalid or expired JWT token",
                details: err.message,
            });
        }
    }

    if (apiKey) {
        try {
            const clientMetadata = await validateApiKey(apiKey);
            if (!clientMetadata) {
                return res.status(401).json({
                    error: "Invalid or expired API Key",
                });
            }

            req.authType = "api_key";
            req.client = clientMetadata;
            return next();
        } catch (err) {
            console.error("API Key authentication error:", err);
            return res.status(500).json({
                error: "Internal server error during authentication",
            });
        }
    }

    return res.status(401).json({
        error: "Invalid authentication method",
    });
}

export default authenticate;

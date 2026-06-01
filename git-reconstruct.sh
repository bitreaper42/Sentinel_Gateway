#!/bin/bash
set -e

# 1. Back up the current directory to a temp folder
TEMP_DIR="/data/projects/Sentinel_temp_backup"
rm -rf "$TEMP_DIR"
cp -r /data/projects/Sentinel "$TEMP_DIR"

# 2. Clean current directory to start fresh (keeping node_modules and git-reconstruct.sh)
find . -maxdepth 1 ! -name 'node_modules' ! -name 'git-reconstruct.sh' ! -name '.' ! -name '..' -exec rm -rf {} +

# 3. Create .gitignore
cat << 'EOF' > .gitignore
node_modules/
.env
keys/private.pem
EOF

# Initialize git repository
git init

# Use existing global git config if present, otherwise fallback to user-specified defaults
GIT_USER_NAME=$(git config --global user.name || echo "")
GIT_USER_EMAIL=$(git config --global user.email || echo "")

if [ -z "$GIT_USER_NAME" ]; then
    git config user.name "bitreaper42"
else
    git config user.name "$GIT_USER_NAME"
fi

if [ -z "$GIT_USER_EMAIL" ]; then
    git config user.email "chaitanyacoder11@gmail.com"
else
    git config user.email "$GIT_USER_EMAIL"
fi

# =========================================================================
# Commit 1: June 1, 2026 - baseline project setup
# =========================================================================
cp "$TEMP_DIR/instruction.md" .
cp "$TEMP_DIR/package-lock.json" .

cat << 'EOF' > package.json
{
    "name": "sentinel",
    "version": "1.0.0",
    "description": "",
    "main": "index.js",
    "type": "module",
    "scripts": {
        "dev": "node src/app.js",
        "user": "node src/services/userService.js",
        "services": "node src/mock-services/adminService.js & node src/mock-services/chatService.js & node src/mock-services/userService.js"
    },
    "keywords": [],
    "author": "",
    "license": "ISC",
    "dependencies": {
        "axios": "^1.18.0",
        "express": "^5.2.1"
    },
    "devDependencies": {
        "nodemon": "^3.1.14"
    }
}
EOF

mkdir -p src/mock-services src/middleware src/config src/routing
cp "$TEMP_DIR/mocks/adminService.js" src/mock-services/
cp "$TEMP_DIR/mocks/chatService.js" src/mock-services/
cp "$TEMP_DIR/mocks/userService.js" src/mock-services/
cp "$TEMP_DIR/src/config/routes.js" src/config/
touch src/config/constants.js src/config/postgres.js src/config/redis.js
touch src/routing/routeResolver.js src/routing/proxyRequest.js
touch src/middleware/rateLimiter.js src/middleware/ipFilter.js src/middleware/auditLogger.js src/middleware/authorize.js src/middleware/requestValidator.js

# Reconstruct original app.js
cat << 'EOF' > src/app.js
import express from "express";
import routes from "./config/routes.js";
import axios from "axios";

const app = express();

app.use(express.json());

app.use(async (req, res) => {
    const parts = req.path.split("/");

    const servicePrefix = "/" + parts[1];

    const remainingPath = parts.slice(2).join("/");

    if (!routes[servicePrefix]) {
        return res.status(404).json({
            error: "Route not found",
        });
    }

    const destURL =
        routes[servicePrefix] + (remainingPath ? `/${remainingPath}` : "");

    try {
        const response = await axios({
            method: req.method,
            url: destURL,
            data: req.body,
            headers: {
                ...req.headers,
            },
        });

        res.status(response.status).send(response.data);
    } catch (err) {
        res.status(err.response?.status || 500).send(err.response?.data);
    }
});

app.listen(3000, () => {
    console.log("Main service running on 3000");
});
EOF

# Reconstruct original authenticate.js (with typo)
cat << 'EOF' > src/middleware/authenticate.js
function authenticate(req, res, next) {
    const authHeader = req.headers.authorization;
    const apiKey = req.headers["x-api-key"];

    if (!authHeader && !apiKey) {
        return res.status(401).json({
            error: "Authentication required",
        });
    }

    if (authHeader) {
        const parts = authHeader.split(" ");

        if (parts.lenngth !== 2 || parts[0].toLowerCase() !== "bearer") {
            return res.status(401).json({
                error: "Invalid Authorization header format",
            });
        }

        const token = parts[1];

        req.authType = "jwt";
        req.token = token;

        return next();
    }

    if (apiKey) {
        req.authType = "api_key";
        return next();
    }

    return res.status(401).json({
        error: "Invalid authentication method",
    });
}

export default authenticate;
EOF

git add .
GIT_AUTHOR_DATE="2026-06-01T12:00:00" GIT_COMMITTER_DATE="2026-06-01T12:00:00" git commit -m "chore: initialize project with instructions and baseline routing"

# =========================================================================
# Commit 2: June 5, 2026 - Restructure to feature-based co-location
# =========================================================================
git rm -r src/mock-services
mkdir -p mocks
cp "$TEMP_DIR/mocks/adminService.js" mocks/
cp "$TEMP_DIR/mocks/chatService.js" mocks/
cp "$TEMP_DIR/mocks/userService.js" mocks/

git rm -r src/middleware
mkdir -p src/auth src/rate-limit src/ip-filter src/rbac src/validation src/audit
# Create authenticate.js in src/auth (fixing the typo)
cat << 'EOF' > src/auth/authenticate.js
function authenticate(req, res, next) {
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

        req.authType = "jwt";
        req.token = token;

        return next();
    }

    if (apiKey) {
        req.authType = "api_key";
        return next();
    }

    return res.status(401).json({
        error: "Invalid authentication method",
    });
}

export default authenticate;
EOF

cp "$TEMP_DIR/src/rate-limit/rateLimiter.js" src/rate-limit/
cp "$TEMP_DIR/src/ip-filter/ipFilter.js" src/ip-filter/
cp "$TEMP_DIR/src/audit/auditLogger.js" src/audit/
cp "$TEMP_DIR/src/rbac/authorize.js" src/rbac/
cp "$TEMP_DIR/src/validation/requestValidator.js" src/validation/

# Re-write package.json with updated script paths
cat << 'EOF' > package.json
{
    "name": "sentinel",
    "version": "1.0.0",
    "description": "",
    "main": "index.js",
    "type": "module",
    "scripts": {
        "dev": "node src/app.js",
        "user": "node mocks/userService.js",
        "services": "node mocks/adminService.js & node mocks/chatService.js & node mocks/userService.js"
    },
    "keywords": [],
    "author": "",
    "license": "ISC",
    "dependencies": {
        "axios": "^1.18.0",
        "express": "^5.2.1"
    },
    "devDependencies": {
        "nodemon": "^3.1.14"
    }
}
EOF

git add .
GIT_AUTHOR_DATE="2026-06-05T12:00:00" GIT_COMMITTER_DATE="2026-06-05T12:00:00" git commit -m "refactor: restructure directories and co-locate middlewares"

# =========================================================================
# Commit 3: June 10, 2026 - Task 1 (Database & dotenv config)
# =========================================================================
cp "$TEMP_DIR/docker-compose.yml" .
cat << 'EOF' > .env.example
PORT=3000
NODE_ENV=development
DATABASE_URL=postgresql://sentinel_user:sentinel_password@localhost:5432/sentinel_db
REDIS_URL=redis://localhost:6379
EOF

mkdir -p src/db
cp "$TEMP_DIR/src/db/postgres.js" src/db/
cp "$TEMP_DIR/src/db/redis.js" src/db/

# Add database dependencies to package.json
cat << 'EOF' > package.json
{
    "name": "sentinel",
    "version": "1.0.0",
    "description": "",
    "main": "index.js",
    "type": "module",
    "scripts": {
        "dev": "node src/app.js",
        "user": "node mocks/userService.js",
        "services": "node mocks/adminService.js & node mocks/chatService.js & node mocks/userService.js"
    },
    "keywords": [],
    "author": "",
    "license": "ISC",
    "dependencies": {
        "axios": "^1.18.0",
        "dotenv": "^16.4.5",
        "express": "^5.2.1",
        "ioredis": "^5.4.1",
        "jsonwebtoken": "^9.0.2",
        "pg": "^8.12.0"
    },
    "devDependencies": {
        "nodemon": "^3.1.14"
    }
}
EOF

# Reconstruct app.js with database imports and dotenv
cat << 'EOF' > src/app.js
import express from "express";
import axios from "axios";
import dotenv from "dotenv";

import routes from "./config/routes.js";
import "./db/postgres.js";
import "./db/redis.js";

dotenv.config();

const app = express();

app.use(express.json());

app.use(async (req, res) => {
    const parts = req.path.split("/");

    const servicePrefix = "/" + parts[1];

    const remainingPath = parts.slice(2).join("/");

    if (!routes[servicePrefix]) {
        return res.status(404).json({
            error: "Route not found",
        });
    }

    const destURL =
        routes[servicePrefix] + (remainingPath ? `/${remainingPath}` : "");

    try {
        const response = await axios({
            method: req.method,
            url: destURL,
            data: req.body,
            headers: {
                ...req.headers,
            },
        });

        res.status(response.status).send(response.data);
    } catch (err) {
        res.status(err.response?.status || 500).send(err.response?.data);
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Main service running on ${PORT}`);
});
EOF

git add .
GIT_AUTHOR_DATE="2026-06-10T12:00:00" GIT_COMMITTER_DATE="2026-06-10T12:00:00" git commit -m "feat(db): configure local services and initialize pg and redis clients"

# =========================================================================
# Commit 4: June 14, 2026 - Task 2 (Initial Rate Limiting)
# =========================================================================
cat << 'EOF' > src/rate-limit/redisLimiter.js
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
EOF

cat << 'EOF' > src/rate-limit/rateLimiter.js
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
EOF

# Update app.js to mount rateLimiter
cat << 'EOF' > src/app.js
import express from "express";
import axios from "axios";
import dotenv from "dotenv";

import routes from "./config/routes.js";
import "./db/postgres.js";
import "./db/redis.js";
import rateLimiter from "./rate-limit/rateLimiter.js";

dotenv.config();

const app = express();

app.use(express.json());

app.use(rateLimiter(5, 10000));

app.use(async (req, res) => {
    const parts = req.path.split("/");

    const servicePrefix = "/" + parts[1];

    const remainingPath = parts.slice(2).join("/");

    if (!routes[servicePrefix]) {
        return res.status(404).json({
            error: "Route not found",
        });
    }

    const destURL =
        routes[servicePrefix] + (remainingPath ? `/${remainingPath}` : "");

    try {
        const response = await axios({
            method: req.method,
            url: destURL,
            data: req.body,
            headers: {
                ...req.headers,
            },
        });

        res.status(response.status).send(response.data);
    } catch (err) {
        res.status(err.response?.status || 500).send(err.response?.data);
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Main service running on ${PORT}`);
});
EOF

git add .
GIT_AUTHOR_DATE="2026-06-14T12:00:00" GIT_COMMITTER_DATE="2026-06-14T12:00:00" git commit -m "feat(rate-limit): implement custom Redis sliding window rate limiter"

# =========================================================================
# Commit 5: June 17, 2026 - Task 3 (JWT & API Keys validation)
# =========================================================================
mkdir -p keys scratch
cp "$TEMP_DIR/keys/public.pem" keys/
cp "$TEMP_DIR/keys/private.pem" keys/
cp "$TEMP_DIR/scratch/seedAndTest.js" scratch/

cat << 'EOF' > schema.sql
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
EOF

cp "$TEMP_DIR/src/auth/jwt.js" src/auth/
cp "$TEMP_DIR/src/auth/apiKey.js" src/auth/

cat << 'EOF' > src/auth/authenticate.js
import { verifyToken } from './jwt.js';
import { validateApiKey } from './apiKey.js';

async function authenticate(req, res, next) {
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
EOF

cat << 'EOF' > src/app.js
import express from "express";
import axios from "axios";
import dotenv from "dotenv";

import routes from "./config/routes.js";
import "./db/postgres.js";
import "./db/redis.js";
import rateLimiter from "./rate-limit/rateLimiter.js";
import authenticate from "./auth/authenticate.js";

dotenv.config();

const app = express();

app.use(express.json());

app.use(rateLimiter(5, 10000));
app.use(authenticate);

app.use(async (req, res) => {
    const parts = req.path.split("/");

    const servicePrefix = "/" + parts[1];

    const remainingPath = parts.slice(2).join("/");

    if (!routes[servicePrefix]) {
        return res.status(404).json({
            error: "Route not found",
        });
    }

    const destURL =
        routes[servicePrefix] + (remainingPath ? `/${remainingPath}` : "");

    try {
        const response = await axios({
            method: req.method,
            url: destURL,
            data: req.body,
            headers: {
                ...req.headers,
            },
        });

        res.status(response.status).send(response.data);
    } catch (err) {
        res.status(err.response?.status || 500).send(err.response?.data);
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Main service running on ${PORT}`);
});
EOF

git add .
GIT_AUTHOR_DATE="2026-06-17T12:00:00" GIT_COMMITTER_DATE="2026-06-17T12:00:00" git commit -m "feat(auth): implement asymmetric JWT and cached API key validation"

# =========================================================================
# Commit 6: June 19, 2026 - Task 4 (RBAC & IP filter)
# =========================================================================
cp "$TEMP_DIR/src/rbac/rules.js" src/rbac/
cp "$TEMP_DIR/src/rbac/authorize.js" src/rbac/
cp "$TEMP_DIR/src/ip-filter/ipFilter.js" src/ip-filter/

cat << 'EOF' > src/app.js
import express from "express";
import axios from "axios";
import dotenv from "dotenv";

import routes from "./config/routes.js";
import "./db/postgres.js";
import "./db/redis.js";
import rateLimiter from "./rate-limit/rateLimiter.js";
import authenticate from "./auth/authenticate.js";
import ipFilter from "./ip-filter/ipFilter.js";
import authorize from "./rbac/authorize.js";

dotenv.config();

const app = express();

app.use(express.json());

app.use(ipFilter);
app.use(rateLimiter(5, 10000));
app.use(authenticate);
app.use(authorize);

app.use(async (req, res) => {
    const parts = req.path.split("/");

    const servicePrefix = "/" + parts[1];

    const remainingPath = parts.slice(2).join("/");

    if (!routes[servicePrefix]) {
        return res.status(404).json({
            error: "Route not found",
        });
    }

    const destURL =
        routes[servicePrefix] + (remainingPath ? `/${remainingPath}` : "");

    try {
        const response = await axios({
            method: req.method,
            url: destURL,
            data: req.body,
            headers: {
                ...req.headers,
            },
        });

        res.status(response.status).send(response.data);
    } catch (err) {
        res.status(err.response?.status || 500).send(err.response?.data);
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Main service running on ${PORT}`);
});
EOF

git add .
GIT_AUTHOR_DATE="2026-06-19T12:00:00" GIT_COMMITTER_DATE="2026-06-19T12:00:00" git commit -m "feat(rbac): enforce role-based access control and dynamic IP filtering"

# =========================================================================
# Commit 7: June 21, 2026 - Task 5 (Tracing & Log Shipper)
# =========================================================================
mkdir -p src/tracing scripts
cp "$TEMP_DIR/src/tracing/tracing.js" src/tracing/
cp "$TEMP_DIR/scripts/logShipper.js" scripts/
cp "$TEMP_DIR/src/audit/auditLogger.js" src/audit/

cat << 'EOF' > schema.sql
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

CREATE TABLE IF NOT EXISTS audit_logs (
    id SERIAL PRIMARY KEY,
    trace_id VARCHAR(36) NOT NULL,
    client_ip VARCHAR(45) NOT NULL,
    client_identifier VARCHAR(100) DEFAULT 'anonymous',
    auth_type VARCHAR(20) DEFAULT 'unauthenticated',
    method VARCHAR(10) NOT NULL,
    route VARCHAR(255) NOT NULL,
    status_code INTEGER,
    duration_ms INTEGER,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
EOF

cat << 'EOF' > package.json
{
    "name": "sentinel",
    "version": "1.0.0",
    "description": "",
    "main": "index.js",
    "type": "module",
    "scripts": {
        "dev": "node src/app.js | node scripts/logShipper.js",
        "user": "node mocks/userService.js",
        "services": "node mocks/adminService.js & node mocks/chatService.js & node mocks/userService.js"
    },
    "keywords": [],
    "author": "",
    "license": "ISC",
    "dependencies": {
        "axios": "^1.18.0",
        "dotenv": "^16.4.5",
        "express": "^5.2.1",
        "ioredis": "^5.4.1",
        "jsonwebtoken": "^9.0.2",
        "pg": "^8.12.0"
    },
    "devDependencies": {
        "nodemon": "^3.1.14"
    }
}
EOF

cat << 'EOF' > src/app.js
import express from "express";
import axios from "axios";
import dotenv from "dotenv";

import routes from "./config/routes.js";
import "./db/postgres.js";
import "./db/redis.js";
import rateLimiter from "./rate-limit/rateLimiter.js";
import authenticate from "./auth/authenticate.js";
import ipFilter from "./ip-filter/ipFilter.js";
import authorize from "./rbac/authorize.js";
import tracing from "./tracing/tracing.js";
import auditLogger from "./audit/auditLogger.js";

dotenv.config();

const app = express();

app.use(express.json());

app.use(tracing);
app.use(auditLogger);
app.use(ipFilter);
app.use(rateLimiter(5, 10000));
app.use(authenticate);
app.use(authorize);

app.use(async (req, res) => {
    const parts = req.path.split("/");

    const servicePrefix = "/" + parts[1];

    const remainingPath = parts.slice(2).join("/");

    if (!routes[servicePrefix]) {
        return res.status(404).json({
            error: "Route not found",
        });
    }

    const destURL =
        routes[servicePrefix] + (remainingPath ? `/${remainingPath}` : "");

    try {
        const response = await axios({
            method: req.method,
            url: destURL,
            data: req.body,
            headers: {
                ...req.headers,
            },
        });

        res.status(response.status).send(response.data);
    } catch (err) {
        res.status(err.response?.status || 500).send(err.response?.data);
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Main service running on ${PORT}`);
});
EOF

git add .
GIT_AUTHOR_DATE="2026-06-21T12:00:00" GIT_COMMITTER_DATE="2026-06-21T12:00:00" git commit -m "feat(audit): implement request tracing and decoupled log shipping pipeline"

# =========================================================================
# Commit 8: June 22, 2026 - Task 6 (Multi-layer Rate Limiting - Today)
# =========================================================================
cp "$TEMP_DIR/src/rate-limit/redisLimiter.js" src/rate-limit/
cp "$TEMP_DIR/src/rate-limit/rateLimiter.js" src/rate-limit/
cp "$TEMP_DIR/src/app.js" src/app.js

# Copy any extra files that might be in the backup
if [ -f "$TEMP_DIR/.env" ]; then
    cp "$TEMP_DIR/.env" .
fi

git add .
if ! git diff-index --quiet HEAD --; then
    GIT_AUTHOR_DATE="2026-06-22T12:00:00" GIT_COMMITTER_DATE="2026-06-22T12:00:00" git commit -m "feat(rate-limit): implement multi-layer rate limiting (IP, User, Org)"
fi

# 4. Clean up temp backup
rm -rf "$TEMP_DIR"
rm -- "$0" # Self-delete script
echo "🎉 Git repository successfully reconstructed with task-wise backdated commits!"

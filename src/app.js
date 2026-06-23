import express from "express";
import axios from "axios";
import dotenv from "dotenv";

import routes from "./config/routes.js";
import "./db/postgres.js";
import "./db/redis.js";

import tracing from "./tracing/tracing.js";
import auditLogger from "./audit/auditLogger.js";
import ipFilter from "./ip-filter/ipFilter.js";
import rateLimiter from "./rate-limit/rateLimiter.js";
import authenticate from "./auth/authenticate.js";
import authorize from "./rbac/authorize.js";

dotenv.config();

const app = express();

app.use(express.json());

// 1. Tracing & Logging
app.use(tracing);
app.use(auditLogger);

// 2. Firewall IP Filter
app.use(ipFilter);

// 3. Stage 1: Pre-Auth Rate Limiting (Fast IP protection - High Ceiling)
app.use(rateLimiter({ type: "ip", limit: 15, windowMs: 10000 }));

// 4. Authenticate credentials (populates req.user or req.client)
app.use(authenticate);

// 5. Stage 2: Post-Auth Rate Limiting (Strict client/org quotas)
app.use(
    rateLimiter({ type: "auth", userLimit: 5, orgLimit: 8, windowMs: 10000 }),
);

// 6. Authorization (RBAC)
app.use(authorize);

// 7. Forward request to mock service
app.use(async (req, res) => {
    const parts = req.path.split("/");
    const servicePrefix = "/" + parts[1];
    const remainingPath = parts.slice(2).join("/");

    // Read from routes.services
    if (!routes.services[servicePrefix]) {
        return res.status(404).json({
            error: "Route not found",
        });
    }

    const destURL =
        routes.services[servicePrefix] +
        (remainingPath ? `/${remainingPath}` : "");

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
    console.log("Main service running on 3000");
});

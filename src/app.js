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

app.use(tracing);

app.use(auditLogger);

// 1. Drop blacklisted IPs immediately
app.use(ipFilter);

// 2. rate limit to 5 requests every 10 seconds (10000ms)
app.use(rateLimiter(5, 10000));

// 3. Authenticate all incoming requests using JWT or API Key
app.use(authenticate);

// 4. Authorize route based on RBAC rules
app.use(authorize);

// 5. Route request to mock service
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
    console.log("Main service running on 3000");
});

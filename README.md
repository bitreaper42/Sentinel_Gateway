# Sentinel API Gateway 🛡️

Sentinel is a production-ready, security-focused API Gateway designed to sit between clients and backend services. It centralizes authentication, authorization, traffic control, security policy enforcement, and audit logging, shielding downstream microservices from security concerns and operational risks.

Unlike typical REST projects, Sentinel focuses entirely on **infrastructure and security engineering**, demonstrating how modern enterprises isolate and enforce security policies at the edge.

---

## 🚀 Key Features & Novelty

- **🛡️ Double-Shield Rate Limiting**: A two-stage rate-limiting pipeline designed to mitigate DDoS and resource-exhaustion attacks:
    - _Stage 1 (Pre-Auth)_: A high-ceiling IP-based sliding window rate limiter (15 requests/10s) that drops connection floods before running expensive cryptographic check loops.
    - _Stage 2 (Post-Auth)_: A strict client/user (5 requests/10s) and pooled organization (8 requests/10s) quota rate limiter evaluated atomically via Redis sorted sets.
- **🔑 Asymmetric Cryptographic JWT Validation**: Uses RSA-256 signatures. The gateway only hosts a `public.pem` key to verify tokens locally. The private key remains secure within the Identity Provider (IdP) service, eliminating the risk of token forgery if the gateway configuration is compromised.
- **⚡ Cached Hashed API Keys**: Keys are hashed using SHA-256 before database lookup to protect against SQL injections and leaks. Validated client metadata (roles, organizations) is cached in Redis for 300 seconds to minimize database lookup overhead.
- **🛑 Real-time IP Firewalling**: Queries a Redis Set (`ip_blacklist`) to drop blacklisted IPs instantly at the very edge of the middleware chain.
- **📊 Decoupled High-Speed Audit Log Shipper**: Avoids database I/O bottlenecks in the main gateway request-response cycle. The gateway outputs structured JSON logs to `stdout`. A decoupled Node.js log-shipper process reads the stream via `stdin`, buffers logs, and performs async bulk inserts of 10 logs into PostgreSQL.
- **🔗 Downstream Context Injection & Sanitization**: Automatically strips incoming `x-user-*` or `x-org-*` headers to prevent client-side header spoofing. After verification, it injects trace IDs and sanitized identity headers to downstream services.
- **📦 Hardened Production Reverse Proxy**: Uses NGINX to terminate client connections, buffer headers/bodies (shielding against Slowloris attacks), hide server banners, and route requests to the internal Gateway container.
- **🔌 Environment-Aware Route Resolver**: Dynamically resolves downstream destinations to container hostnames in Docker/Production (via Docker DNS) or to `localhost` in local development environments.

---

## 🧱 Architecture Design

The diagram below details the path of a client request passing through NGINX, the Sentinel Gateway middlewares, and downstream microservices:

```mermaid
graph TD
    Client["Client Request"] -->|Port 80| Nginx["NGINX Reverse Proxy"]
    Nginx -->|Port 3000| Gateway["Sentinel Express Gateway"]

    subgraph Gateway Middlewares
        Gateway --> Tracing["[1] Tracing & Logging (Injects UUID Trace-ID)"]
        Tracing --> IpFilter["[2] IP Firewall (Checks Redis ip_blacklist)"]
        IpFilter --> PreAuthLimit["[3] Pre-Auth Rate Limiter (Sliding Window IP check)"]
        PreAuthLimit --> Auth["[4] Authenticate (Verify RS256 JWT / SHA-256 API Key)"]
        Auth --> PostAuthLimit["[5] Post-Auth Rate Limiter (Sliding Window User & Org check)"]
        PostAuthLimit --> RBAC["[6] RBAC Middleware (Checks Role Permissions)"]
        RBAC --> RouteResolve["[7] Dynamic Resolver (Docker DNS vs Localhost)"]
    end

    RouteResolve -->|Forwarded Request| Downstream{"Downstream Services"}
    Downstream --> UserService["User Service (Port 3001)"]
    Downstream --> ChatService["Chat Service (Port 3002)"]
    Downstream --> AdminService["Admin Service (Port 3003)"]

    subgraph Out-of-Band Audit Logging
        Gateway -.->|stdout JSON| LogShipper["Log Shipper (scripts/logShipper.js)"]
        LogShipper -.->|Async Bulk Insert| Postgres[("PostgreSQL")]
    end

    subgraph Memory Cache & State
        IpFilter -.-> Redis[("Redis")]
        PreAuthLimit -.-> Redis
        Auth -.-> Redis
        PostAuthLimit -.-> Redis
    end
```

---

## 🛠️ Technology Stack

- **Gateway Engine**: Node.js & Express (ES Modules)
- **Reverse Proxy / Security Buffer**: NGINX
- **Cache & Rate Limiting Storage**: Redis (`ioredis`)
- **Persistent Data Store**: PostgreSQL (`pg`)
- **Cryptographic & Security Utilities**: `jsonwebtoken` (RS256 validation), native `crypto` (SHA-256 hashing)
- **Containerization**: Docker & Docker Compose

---

## 📁 Directory Structure

```text
├── docker/
│   └── nginx.conf                 # Hardened NGINX reverse proxy setup
├── keys/
│   ├── public.pem                 # Public RSA key for local JWT verification
│   └── private.pem                # Private RSA key (for mock token signing/seeding)
├── mocks/
│   ├── adminService.js            # Mock Admin Service (internal port 3003)
│   ├── chatService.js             # Mock Chat Service (internal port 3002)
│   └── userService.js             # Mock User Service (internal port 3001)
├── scripts/
│   └── logShipper.js              # Decoupled log consumer and DB shipper
├── src/
│   ├── app.js                     # Main Gateway Entrypoint & Router
│   ├── audit/
│   │   └── auditLogger.js         # Audit log format formatter & stdout printer
│   ├── auth/
│   │   ├── authenticate.js        # Authenticator Orchestrator (Bypass, JWT, API Key)
│   │   ├── apiKey.js              # SHA-256 hashing and Redis cache lookup
│   │   └── jwt.js                 # Local RS256 JWT signature verification
│   ├── config/
│   │   └── routes.js              # Configured public routes & downstream services
│   ├── db/
│   │   ├── postgres.js            # Postgres connection pooling
│   │   └── redis.js               # Redis client connection
│   ├── ip-filter/
│   │   └── ipFilter.js            # Redis set-based IP firewall check
│   ├── rate-limit/
│   │   ├── rateLimiter.js         # Two-stage Express rate limiter interface
│   │   └── redisLimiter.js        # Sliding Window / ZSET multi-exec atomic checks
│   ├── rbac/
│   │   ├── authorize.js           # RBAC controller middleware
│   │   └── rules.js               # Allowed routes matrix per role
│   ├── routing/
│   │   └── routeResolver.js       # Dynamic Docker DNS / Localhost switcher
│   └── tracing/
│       └── tracing.js             # Trace-ID injector
├── Dockerfile                     # Multi-stage optimized gateway Docker image
├── docker-compose.prod.yml        # Orchestration definition for the stack
├── schema.sql                     # Database schema setup (api_keys & audit_logs)
└── package.json                   # Node package definitions and build scripts
```

---

## ⚙️ Environment Configuration

Create a `.env` file in the root directory based on the following template:

```ini
PORT=3000
NODE_ENV=production

# Database Credentials
DB_USER=sentinel_user
DB_PASSWORD=sentinel_password
DB_NAME=sentinel_db

# Local Development URLs (for npm run dev)
DATABASE_URL=postgresql://sentinel_user:sentinel_password@localhost:5432/sentinel_db
REDIS_URL=redis://localhost:6379

# Docker Internal Network URLs (for Docker Compose)
DOCKER_DATABASE_URL=postgresql://sentinel_user:sentinel_password@postgres:5432/sentinel_db
DOCKER_REDIS_URL=redis://redis:6379
```

---

## 🚀 Setup & Execution

### 1. Production Mode (Docker Compose - Recommended)

This runs the entire system under Docker. NGINX will expose only port `80` to the host machine. All database connections and microservice endpoints are locked inside the container network.

1.  Start the stack:
    ```bash
    docker compose -f docker-compose.prod.yml up -d --build
    ```
2.  Seed the Postgres DB and Redis with test credentials, public/private keys, and blacklisted IPs:
    ```bash
    # Run the test seed script locally (Ensure local npm dependencies are installed)
    npm install
    node scratch/seedAndTest.js
    ```
3.  Access the Gateway via NGINX:
    ```bash
    curl -i http://localhost/users/profile
    ```

### 2. Local Development Mode

To run Sentinel directly on your host machine for development (without NGINX):

1.  Spin up Redis and PostgreSQL containers only:
    ```bash
    docker compose up -d postgres redis
    ```
2.  Install dependencies and start the gateway alongside the log shipper:
    ```bash
    npm install
    npm run dev
    ```
3.  In another terminal, start the mock downstream services:
    ```bash
    npm run services
    ```

---

## 🧪 Integration Testing & Verification

A testing suite is available in `scratch/seedAndTest.js` to seed the database and verify security mechanisms.

### Manual API Verification Commands:

- **Public Route Access** (No credentials required):
    ```bash
    curl -i http://localhost/users/register
    ```
- **Unauthorized Request** (No credentials):
    ```bash
    curl -i http://localhost/users/profile
    # Expected: 401 Unauthorized
    ```
- **API Key Authentication**:
    ```bash
    curl -i -H "x-api-key: sentinel_test_key_123456" http://localhost/ai-chat/rooms
    # Expected: 200 OK with x-trace-id injection
    ```
- **RBAC Violation**:
    ```bash
    # An API Key with 'api-consumer' role trying to access '/users'
    curl -i -H "x-api-key: sentinel_test_key_123456" http://localhost/users/profile
    # Expected: 403 Forbidden
    ```
- **Rate Limiting Quotas**:
  Fire more than 5 requests within 10 seconds:
    ```bash
    for i in {1..6}; do curl -H "x-api-key: sentinel_test_key_123456" http://localhost/ai-chat/rooms; echo ""; done
    # Expected: The 6th request returns 429 Too Many Requests
    ```
- **Dynamic IP Blacklisting**:
  Add the host IP to the Redis blacklist:
    ```bash
    docker exec -it sentinel_redis_prod redis-cli sadd ip_blacklist "127.0.0.1"
    curl -i http://localhost/users/register
    # Expected: 403 Forbidden
    ```

---

## ⚡ Performance Benchmarks

To validate that Sentinel is production-ready, we conducted high-load benchmarking using ApacheBench (`ab`) against the Gateway running in Docker containerization through NGINX on a standard development machine.

### Benchmark Scenarios:

1. **Scenario A (JWT Authentication & Routing)**: Full proxy routing to `USER_SERVICE` under JWT verification using asymmetric `RS256` keys.
2. **Scenario B (API Key Caching & Routing)**: Full proxy routing to `CHAT_SERVICE` under API-Key authentication utilizing a Redis metadata cache.
3. **Scenario C (Rate-Limiter & Firewall Dropping)**: Instant blocking of requests at the firewall layer or rate limit threshold.

### Performance Summary Table:

| Scenario                                 | Concurrency |  Requests / Sec   | Avg. Latency (Mean) | 99% Latency | Key Engineering Takeaways                                                      |
| :--------------------------------------- | :---------: | :---------------: | :-----------------: | :---------: | :----------------------------------------------------------------------------- |
| **Scenario A (JWT / RS256)**             |     10      | **387.12 req/s**  |      25.83 ms       |  72.00 ms   | Authenticated locally via public RSA key; CPU-bound cryptographic operations.  |
| **Scenario B (API Key Cache)**           |     10      | **576.14 req/s**  |      17.35 ms       |  27.00 ms   | Blazing fast due to SHA-256 caching in Redis (bypassing Postgres DB query).    |
| **Scenario C (Firewall / Limiter Drop)** |     10      | **1448.23 req/s** |       6.90 ms       |  30.00 ms   | Evaluated at the edge; drops connections instantly via atomic Redis pipelines. |

> [!NOTE]
> Under heavy loads, the decoupled **Log Shipper** successfully buffered and bulk-inserted all request audit logs to PostgreSQL asynchronously in batches of 10, completely shielding the core routing loop from database disk write latency.

---

## 🛠️ Key Design & Engineering Decisions

- **No Redis-Based Routing Table**: Dropped central Redis lookups for routing targets to remove database I/O overhead on routing. Instead, we use a synchronous, environment-aware resolver class (`routeResolver.js`) that auto-resolves hosts statically based on config files and `NODE_ENV`.
- **Slide-Window ZSET over Token Bucket**: Token Bucket can suffer from burst synchronization issues in distributed architectures. We implemented sliding-window rate limiting using sorted sets `ZSET` which naturally scales across multiple instances and ensures absolute request control.
- **Stdout Piping for Auditing**: Writing logs to PostgreSQL directly from the application layer blocks the main event loop during high database loads. Piping JSON to `stdout` lets the operating system handle the process boundary streaming, while the separate `logShipper.js` handles buffering, retry logic, and Postgres bulk insertion safely.
- **Explicit Header Sanitization**: In addition to generating and propagating a downstream trace-ID, the gateway deletes client-provided metadata headers (`x-user-id`, `x-user-role`, `x-org-id`) before request forwarding to prevent client header injection.

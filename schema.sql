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

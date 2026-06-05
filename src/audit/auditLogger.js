export default function auditLogger(req, res, next) {
    const start = Date.now();

    res.on("finish", () => {
        const duration = Date.now() - start;

        let clientIdentifier = "anonymous";
        let authType = "unauthenticated";

        if (req.authType === "jwt" && req.user) {
            clientIdentifier = req.user.userId || req.user.email || "jwt-user";
            authType = "jwt";
        } else if (req.authType === "api_key" && req.client) {
            clientIdentifier = req.client.client_name || "api-key-client";
            authType = "api_key";
        }

        // Create a structured log object
        const auditRecord = {
            log_type: "audit", // Identifier key so the shipper knows this is an audit log
            trace_id: req.traceId || "N/A",
            client_ip: req.ip || req.headers["x-forwarded-for"] || "127.0.0.1",
            client_identifier: clientIdentifier,
            auth_type: authType,
            method: req.method,
            route: req.path,
            status_code: res.statusCode,
            duration_ms: duration,
            timestamp: new Date().toISOString(),
        };

        // Write directly to stdout (console) as a single line
        console.log(JSON.stringify(auditRecord));
    });

    next();
}

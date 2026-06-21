import crypto from "crypto";

export default function tracing(req, res, next) {
    // Read incoming X-Trace-Id if client passed one, otherwise generate a new UUID
    const traceId = req.headers["x-trace-id"] || crypto.randomUUID();

    // Attach to request object for downstream middleware use
    req.traceId = traceId;

    // Inject into headers so our Axios proxy forwards it automatically
    req.headers["x-trace-id"] = traceId;

    // Set header on the client response as well
    res.setHeader("X-Trace-Id", traceId);

    next();
}

import readline from "readline";
import pg from "pg";
import dotenv from "dotenv";

dotenv.config();

const { Pool } = pg;
const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
});

const BATCH_SIZE = 10;
const FLUSH_INTERVAL_MS = 3000;
let logBuffer = [];
let flushTimeout = null;

// Helper to bulk insert logs into PostgreSQL
async function flushLogs() {
    if (logBuffer.length === 0) return;

    const logsToWrite = [...logBuffer];
    logBuffer = [];

    if (flushTimeout) {
        clearTimeout(flushTimeout);
        flushTimeout = null;
    }

    const values = [];
    const placeholders = [];

    logsToWrite.forEach((log, index) => {
        const offset = index * 8;
        placeholders.push(
            `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5}, $${offset + 6}, $${offset + 7}, $${offset + 8})`,
        );

        values.push(
            log.trace_id,
            log.client_ip,
            log.client_identifier,
            log.auth_type,
            log.method,
            log.route,
            log.status_code,
            log.duration_ms,
        );
    });

    const query = `
        INSERT INTO audit_logs (trace_id, client_ip, client_identifier, auth_type, method, route, status_code, duration_ms)
        VALUES ${placeholders.join(", ")};
    `;

    try {
        await pool.query(query, values);
        // We write to stderr to print log shipper status messages without feeding them back into standard stdout loops
        console.error(
            `[Log Shipper] Successfully shipped ${logsToWrite.length} logs to PostgreSQL.`,
        );
    } catch (err) {
        console.error("[Log Shipper Error] Failed to write to Postgres:", err);
        // Put logs back at the beginning of the buffer to retry
        logBuffer.unshift(...logsToWrite);
    }
}

// Read lines from stdin (piped output from the gateway app)
const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: false,
});

rl.on("line", (line) => {
    try {
        // Try parsing the line as JSON
        const logData = JSON.parse(line);

        // If it's specifically an audit log, buffer it
        if (logData.log_type === "audit") {
            logBuffer.push(logData);

            if (logBuffer.length >= BATCH_SIZE) {
                flushLogs();
            } else if (!flushTimeout) {
                flushTimeout = setTimeout(flushLogs, FLUSH_INTERVAL_MS);
            }
        } else {
            // If it's a JSON log but not an audit log, print it normally
            console.log(line);
        }
    } catch (err) {
        // If it's not JSON (like "Main service running on 3000"), print it directly to the terminal
        console.log(line);
    }
});

// Flush any remaining logs when the process exits
process.on("SIGINT", async () => {
    await flushLogs();
    process.exit(0);
});

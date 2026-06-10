import pg from "pg";
import dotenv from "dotenv";

dotenv.config();

const { Pool } = pg;

// init connection pool
const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
});

// Force the pool to establish a connection by running a test query
pool.query("SELECT NOW()", (err, res) => {
    if (err) {
        console.error("PostgreSQL Connection Test Failed:", err.message);
    } else {
        console.log(
            "PostgreSQL Connection Test Succeeded! Database time:",
            res.rows[0].now,
        );
    }
});

pool.on("connect", () => {
    console.log("Successfully connected to PostgreSQL database pool");
});

pool.on("error", (err) => {
    console.error("Unexpected database client pool error:", err);
    process.exit(-1); // Critical failure: exit process
});

export default pool;

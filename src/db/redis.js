import Redis from "ioredis";
import dotenv from "dotenv";

// Load env vars
dotenv.config();

// create redis-client instance
const redis = new Redis(process.env.REDIS_URL || "redis://localhost:6379");

redis.on("connect", () => {
    console.log("Successfully connected to Redis");
});

redis.on("error", (err) => {
    console.log("Redis Connection Error: ", err);
});

export default redis;

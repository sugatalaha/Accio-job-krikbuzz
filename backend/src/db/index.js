import pg from "pg";
import Redis from "ioredis";

const { Pool } = pg;

export const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL ||
    "postgres://krikbuzz:krikbuzz@localhost:5432/krikbuzz",
});
export const redis = new Redis(
  process.env.REDIS_URL || "redis://localhost:6379",
);

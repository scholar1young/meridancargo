import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required");
}

const globalForDb = globalThis as typeof globalThis & {
  __meridianPostgresqlPool?: Pool;
};

export const pool =
  globalForDb.__meridianPostgresqlPool ??
  new Pool({
    connectionString: databaseUrl,

    // Keep the pool small and predictable when using Supabase Pooler.
    max: 5,

    // Don't keep unused connections around indefinitely.
    idleTimeoutMillis: 20_000,

    // Fail reasonably quickly if a new DB connection cannot be established.
    connectionTimeoutMillis: 10_000,

    // Help prevent connections from being silently dropped while idle.
    keepAlive: true,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.__meridianPostgresqlPool = pool;
}

export const db = drizzle(pool);
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

export class DatabaseNotConfiguredError extends Error {
  constructor() {
    super(
      "DATABASE_URL is not configured. Copy .env.example to .env and set a Neon PostgreSQL connection string.",
    );
    this.name = "DatabaseNotConfiguredError";
  }
}

type Db = NodePgDatabase<typeof schema>;

const globalForDb = globalThis as unknown as {
  kinglottoPool?: Pool;
  kinglottoDb?: Db;
};

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

export function getDb(): Db {
  if (!isDatabaseConfigured()) {
    throw new DatabaseNotConfiguredError();
  }

  if (!globalForDb.kinglottoDb) {
    const pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: process.env.NODE_ENV === "production" ? 5 : 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
      ssl:
        process.env.DATABASE_URL?.includes("sslmode=require") ||
        process.env.DATABASE_URL?.includes("neon.tech")
          ? { rejectUnauthorized: false }
          : undefined,
    });

    pool.on("error", (error) => {
      console.error("[db] idle client error", error);
    });

    globalForDb.kinglottoPool = pool;
    globalForDb.kinglottoDb = drizzle(pool, { schema });
  }

  return globalForDb.kinglottoDb;
}

export function getPool(): Pool {
  getDb();
  return globalForDb.kinglottoPool as Pool;
}

export async function closeDb(): Promise<void> {
  if (globalForDb.kinglottoPool) {
    await globalForDb.kinglottoPool.end();
    globalForDb.kinglottoPool = undefined;
    globalForDb.kinglottoDb = undefined;
  }
}

export { schema };

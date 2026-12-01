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

export function normalizeDatabaseUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    const sslmode = parsed.searchParams.get("sslmode");
    if (sslmode === "require" || sslmode === "prefer" || sslmode === "verify-ca") {
      parsed.searchParams.set("sslmode", "verify-full");
    }
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

export function getDb(): Db {
  if (!isDatabaseConfigured()) {
    throw new DatabaseNotConfiguredError();
  }

  if (!globalForDb.kinglottoDb) {
    const connectionString = normalizeDatabaseUrl(process.env.DATABASE_URL!);
    const pool = new Pool({
      connectionString,
      max: process.env.NODE_ENV === "production" ? 5 : 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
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

import "dotenv/config";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { normalizeDatabaseUrl } from "../src/db";

async function main() {
  const url =
    process.env.DATABASE_URL_UNPOOLED ??
    process.env.DIRECT_URL ??
    process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL_UNPOOLED, DIRECT_URL, or DATABASE_URL is required");
  }

  const pool = new Pool({
    connectionString: normalizeDatabaseUrl(url),
  });

  try {
    const db = drizzle(pool);
    await migrate(db, { migrationsFolder: "./drizzle" });
    console.log("✓ Database migrations applied");
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error("✗ Migration failed:", error);
  process.exit(1);
});

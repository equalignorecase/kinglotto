import "dotenv/config";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { normalizeDatabaseUrl } from "../src/db";
import { dataSources, lotteryTypes } from "../src/db/schema";
import {
  DATA_SOURCE_SEEDS,
  LOTTERY_TYPE_SEEDS,
} from "../src/lib/lotteries";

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

  const db = drizzle(pool);

  try {
    for (const lottery of LOTTERY_TYPE_SEEDS) {
      await db
        .insert(lotteryTypes)
        .values(lottery)
        .onConflictDoUpdate({
          target: lotteryTypes.slug,
          set: {
            nameTh: lottery.nameTh,
            nameEn: lottery.nameEn,
            description: lottery.description,
            updatedAt: new Date(),
          },
        });
    }

    for (const source of DATA_SOURCE_SEEDS) {
      await db
        .insert(dataSources)
        .values(source)
        .onConflictDoUpdate({
          target: dataSources.slug,
          set: {
            name: source.name,
            kind: source.kind,
            baseUrl: source.baseUrl,
            attributionText: source.attributionText,
            attributionUrl: source.attributionUrl,
            license: source.license,
          },
        });
    }

    console.log(
      `✓ Seeded ${LOTTERY_TYPE_SEEDS.length} lottery types and ${DATA_SOURCE_SEEDS.length} data sources`,
    );
    console.log(
      "  No lottery results were seeded. Use `pnpm data:import` or `pnpm data:sync`.",
    );
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error("✗ Seed failed:", error);
  process.exit(1);
});

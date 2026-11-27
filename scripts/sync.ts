import "dotenv/config";
import { closeDb } from "../src/db";
import {
  acquireSyncLock,
  syncAllLotteries,
  syncLottery,
} from "../src/lib/sync";
import { isLotterySlug, type LotterySlug } from "../src/lib/lotteries";

function readArg(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  if (index >= 0) return process.argv[index + 1];
  const prefixed = process.argv.find((arg) => arg.startsWith(`--${name}=`));
  return prefixed ? prefixed.split("=").slice(1).join("=") : undefined;
}

async function main() {
  const requested = readArg("lottery");
  const fillGaps = !process.argv.includes("--no-fill-gaps");

  if (requested && !isLotterySlug(requested)) {
    throw new Error(
      `Unknown lottery "${requested}". Use thai-government or lao-lottery.`,
    );
  }

  const lock = await acquireSyncLock();
  if (!lock.acquired) {
    console.log("Another sync is already running. Exiting.");
    await lock.release();
    return;
  }

  try {
    const summaries = requested
      ? [
          await syncLottery(requested as LotterySlug, {
            fillGaps,
            onProgress: (message) => console.log(`  · ${message}`),
          }),
        ]
      : await syncAllLotteries({
          fillGaps,
          onProgress: (message) => console.log(`  · ${message}`),
        });

    for (const summary of summaries) {
      console.log(
        `${summary.status === "error" ? "✗" : "✓"} ${summary.lotterySlug} [${summary.provider ?? "no-provider"}] ` +
          `fetched=${summary.fetchedCount} inserted=${summary.insertedCount} ` +
          `updated=${summary.updatedCount} skipped=${summary.skippedCount} ` +
          `conflicts=${summary.conflictCount}`,
      );
      if (summary.errorMessage) console.error(`  ${summary.errorMessage}`);
      for (const message of summary.messages.slice(0, 10)) {
        console.log(`  ${message}`);
      }
    }

    if (summaries.some((summary) => summary.status === "error")) {
      process.exitCode = 1;
    }
  } finally {
    await lock.release();
  }
}

main()
  .catch((error) => {
    console.error("✗ Sync failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDb();
  });

"use server";

import { revalidatePath } from "next/cache";
import { isLotterySlug, type LotterySlug } from "@/lib/lotteries";
import {
  acquireSyncLock,
  syncAllLotteries,
  syncLottery,
} from "@/lib/sync";

export interface SyncActionResult {
  ok: boolean;
  message: string;
  inserted: number;
  updated: number;
  skipped: number;
}

export async function syncLatestDrawsAction(
  lottery?: LotterySlug,
): Promise<SyncActionResult> {
  if (lottery && !isLotterySlug(lottery)) {
    return {
      ok: false,
      message: "ประเภทหวยไม่ถูกต้อง",
      inserted: 0,
      updated: 0,
      skipped: 0,
    };
  }

  const lock = await acquireSyncLock();
  if (!lock.acquired) {
    return {
      ok: false,
      message: "กำลังอัปเดตข้อมูลอยู่แล้ว กรุณารอสักครู่",
      inserted: 0,
      updated: 0,
      skipped: 0,
    };
  }

  try {
    const summaries = lottery
      ? [await syncLottery(lottery, { fillGaps: true })]
      : await syncAllLotteries({ fillGaps: true });

    const inserted = summaries.reduce((sum, s) => sum + s.insertedCount, 0);
    const updated = summaries.reduce((sum, s) => sum + s.updatedCount, 0);
    const skipped = summaries.reduce((sum, s) => sum + s.skippedCount, 0);
    const errors = summaries.filter((s) => s.status === "error");

    revalidatePath("/");
    revalidatePath("/history");
    revalidatePath("/data-health");

    if (errors.length === summaries.length) {
      return {
        ok: false,
        message: errors[0]?.errorMessage || "อัปเดตข้อมูลไม่สำเร็จ",
        inserted,
        updated,
        skipped,
      };
    }

    if (inserted > 0 || updated > 0) {
      return {
        ok: true,
        message: `อัปเดตสำเร็จ (+${inserted} งวดใหม่${updated > 0 ? `, แก้ไข ${updated}` : ""})`,
        inserted,
        updated,
        skipped,
      };
    }

    return {
      ok: true,
      message: "ข้อมูลเป็นงวดล่าสุดอยู่แล้ว",
      inserted,
      updated,
      skipped,
    };
  } catch (error) {
    console.error("[syncLatestDrawsAction] failed", error);
    return {
      ok: false,
      message: "เชื่อมต่อแหล่งข้อมูลไม่สำเร็จ กรุณาลองใหม่",
      inserted: 0,
      updated: 0,
      skipped: 0,
    };
  } finally {
    await lock.release();
  }
}

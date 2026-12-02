import { afterEach, describe, expect, it } from "vitest";
import { addDaysIso, eachDate, isValidIsoDate } from "@/lib/utils";
import { configuredSyncSecret, verifySecret } from "@/lib/api/auth";
import { decideDrawWrite } from "@/lib/sync/decide";

describe("date utilities (UTC regression)", () => {
  it("advances ISO dates cleanly without timezone loop", () => {
    expect(addDaysIso("2024-12-01", 1)).toBe("2024-12-02");
    expect(addDaysIso("2024-12-31", 1)).toBe("2025-01-01");
    expect(addDaysIso("2024-02-28", 1)).toBe("2024-02-29"); // leap year

    const span = [...eachDate("2024-12-29", "2025-01-02")];
    expect(span).toEqual([
      "2024-12-29",
      "2024-12-30",
      "2024-12-31",
      "2025-01-01",
      "2025-01-02",
    ]);
    expect(isValidIsoDate("2024-02-29")).toBe(true);
    expect(isValidIsoDate("2025-02-29")).toBe(false);
  });
});

describe("sync auth & write safety", () => {
  const prevSync = process.env.SYNC_SECRET;
  const prevCron = process.env.CRON_SECRET;

  afterEach(() => {
    if (prevSync === undefined) delete process.env.SYNC_SECRET;
    else process.env.SYNC_SECRET = prevSync;
    if (prevCron === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = prevCron;
  });

  it("supports both SYNC_SECRET and CRON_SECRET fallback", () => {
    delete process.env.SYNC_SECRET;
    delete process.env.CRON_SECRET;
    expect(configuredSyncSecret()).toBeNull();

    process.env.CRON_SECRET = "cron-only-secret";
    expect(configuredSyncSecret()).toBe("cron-only-secret");
    expect(verifySecret("cron-only-secret", configuredSyncSecret())).toBe(true);
    expect(verifySecret("wrong", configuredSyncSecret())).toBe(false);

    process.env.SYNC_SECRET = "sync-priority";
    expect(configuredSyncSecret()).toBe("sync-priority");
  });

  it("never overwrites confirmed official draws with differing data", () => {
    const decision = decideDrawWrite(
      {
        status: "confirmed",
        sourceSlug: "glo-official",
        prizes: [{ slug: "last-two-digit", numbers: ["64"] }],
      },
      {
        status: "provisional",
        sourceSlug: "phonhuai-public",
        prizes: [{ slug: "last-two-digit", numbers: ["99"] }],
      },
    );
    expect(decision.action).toBe("conflict");
  });
});

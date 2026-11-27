export const LOTTERY_SLUGS = ["thai-government", "lao-lottery"] as const;
export type LotterySlug = (typeof LOTTERY_SLUGS)[number];

export type PrizeCategory = "main" | "digit";

export interface PrizeDefinition {
  slug: string;
  nameTh: string;
  digitCount: number;
  /** How many numbers of this prize are drawn per draw. */
  picksPerDraw: number;
  category: PrizeCategory;
  /** True when this prize can be compared against the same prize in another lottery. */
  comparable: boolean;
}

export interface LotteryDefinition {
  slug: LotterySlug;
  nameTh: string;
  nameEn: string;
  shortNameTh: string;
  description: string;
  providerSlug: string;
  fallbackProviderSlug?: string;
  defaultPrizeSlug: string;
  prizes: PrizeDefinition[];
}

const THAI_PRIZES: PrizeDefinition[] = [
  {
    slug: "first-prize",
    nameTh: "รางวัลที่ 1",
    digitCount: 6,
    picksPerDraw: 1,
    category: "main",
    comparable: false,
  },
  {
    slug: "near-first-prize",
    nameTh: "รางวัลข้างเคียงรางวัลที่ 1",
    digitCount: 6,
    picksPerDraw: 2,
    category: "main",
    comparable: false,
  },
  {
    slug: "second-prize",
    nameTh: "รางวัลที่ 2",
    digitCount: 6,
    picksPerDraw: 5,
    category: "main",
    comparable: false,
  },
  {
    slug: "third-prize",
    nameTh: "รางวัลที่ 3",
    digitCount: 6,
    picksPerDraw: 10,
    category: "main",
    comparable: false,
  },
  {
    slug: "fourth-prize",
    nameTh: "รางวัลที่ 4",
    digitCount: 6,
    picksPerDraw: 50,
    category: "main",
    comparable: false,
  },
  {
    slug: "fifth-prize",
    nameTh: "รางวัลที่ 5",
    digitCount: 6,
    picksPerDraw: 100,
    category: "main",
    comparable: false,
  },
  {
    slug: "first-three-digit",
    nameTh: "เลขหน้า 3 ตัว",
    digitCount: 3,
    picksPerDraw: 2,
    category: "digit",
    comparable: false,
  },
  {
    slug: "last-three-digit",
    nameTh: "เลขท้าย 3 ตัว",
    digitCount: 3,
    picksPerDraw: 2,
    category: "digit",
    comparable: true,
  },
  {
    slug: "last-two-digit",
    nameTh: "เลขท้าย 2 ตัว",
    digitCount: 2,
    picksPerDraw: 1,
    category: "digit",
    comparable: true,
  },
];

const LAO_PRIZES: PrizeDefinition[] = [
  {
    slug: "last-four-digit",
    nameTh: "เลขท้าย 4 ตัว",
    digitCount: 4,
    picksPerDraw: 1,
    category: "digit",
    comparable: false,
  },
  {
    slug: "last-three-digit",
    nameTh: "เลขท้าย 3 ตัว",
    digitCount: 3,
    picksPerDraw: 1,
    category: "digit",
    comparable: true,
  },
  {
    slug: "last-two-digit",
    nameTh: "เลขท้าย 2 ตัว",
    digitCount: 2,
    picksPerDraw: 1,
    category: "digit",
    comparable: true,
  },
];

export const LOTTERIES: Record<LotterySlug, LotteryDefinition> = {
  "thai-government": {
    slug: "thai-government",
    nameTh: "สลากกินแบ่งรัฐบาลไทย",
    nameEn: "Thai Government Lottery",
    shortNameTh: "หวยไทย",
    description:
      "ผลสลากกินแบ่งรัฐบาลจากสำนักงานสลากกินแบ่งรัฐบาล (GLO) งวดวันที่ 1 และ 16 ของทุกเดือน",
    providerSlug: "glo-official",
    fallbackProviderSlug: "phonhuai-public",
    defaultPrizeSlug: "last-two-digit",
    prizes: THAI_PRIZES,
  },
  "lao-lottery": {
    slug: "lao-lottery",
    nameTh: "หวยลาวพัฒนา",
    nameEn: "Lao Development Lottery",
    shortNameTh: "หวยลาว",
    description:
      "ผลหวยลาวพัฒนาจากแหล่งข้อมูลสาธารณะ ออกทุกวันจันทร์และพฤหัสบดี (ตามประกาศของผู้ให้บริการข้อมูล)",
    providerSlug: "phonhuai-public",
    defaultPrizeSlug: "last-two-digit",
    prizes: LAO_PRIZES,
  },
};

export const LOTTERY_LIST: LotteryDefinition[] = Object.values(LOTTERIES);

export function isLotterySlug(value: string): value is LotterySlug {
  return (LOTTERY_SLUGS as readonly string[]).includes(value);
}

export function getLottery(slug: string): LotteryDefinition | undefined {
  return isLotterySlug(slug) ? LOTTERIES[slug] : undefined;
}

export function getPrize(
  lotterySlug: LotterySlug,
  prizeSlug: string,
): PrizeDefinition | undefined {
  return LOTTERIES[lotterySlug].prizes.find((p) => p.slug === prizeSlug);
}

export function getComparablePrizes(): Array<{
  slug: string;
  nameTh: string;
  digitCount: number;
}> {
  const bySlug = new Map<string, PrizeDefinition>();
  for (const lottery of LOTTERY_LIST) {
    for (const prize of lottery.prizes) {
      if (prize.comparable && !bySlug.has(prize.slug)) {
        bySlug.set(prize.slug, prize);
      }
    }
  }
  return [...bySlug.values()].map((p) => ({
    slug: p.slug,
    nameTh: p.nameTh,
    digitCount: p.digitCount,
  }));
}

export const DATA_SOURCE_SEEDS = [
  {
    slug: "glo-official",
    name: "สำนักงานสลากกินแบ่งรัฐบาล (GLO)",
    kind: "official" as const,
    baseUrl: "https://www.glo.or.th",
    attributionText: "สำนักงานสลากกินแบ่งรัฐบาล",
    attributionUrl: "https://www.glo.or.th",
    license: "Creative Commons Non-Commercial (Any)",
  },
  {
    slug: "phonhuai-public",
    name: "ผลหวย.com",
    kind: "public" as const,
    baseUrl: "https://xn--t3cmiit.com",
    attributionText: "ผลหวย.com",
    attributionUrl: "https://xn--t3cmiit.com",
    license: "CC BY 4.0 (ตามที่ผู้ให้บริการระบุ)",
  },
  {
    slug: "manual-import",
    name: "ไฟล์นำเข้าที่ผู้ใช้ตรวจสอบแล้ว",
    kind: "manual" as const,
    baseUrl: "https://www.glo.or.th",
    attributionText: "ข้อมูลนำเข้าโดยผู้ใช้",
    attributionUrl: "https://www.glo.or.th",
    license: "เป็นไปตามแหล่งข้อมูลต้นทางของผู้ใช้",
  },
];

export const LOTTERY_TYPE_SEEDS = LOTTERY_LIST.map((lottery) => ({
  slug: lottery.slug,
  nameTh: lottery.nameTh,
  nameEn: lottery.nameEn,
  description: lottery.description,
}));

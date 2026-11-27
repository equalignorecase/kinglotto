export interface DrawNumbers {
  drawDate: string;
  drawIdentifier?: string;
  numbers: string[];
}

export interface CountEntry {
  value: string;
  count: number;
  relative: number;
}

export interface PositionFrequency {
  position: number;
  total: number;
  entries: CountEntry[];
}

export interface FrequencyResult {
  totalObservations: number;
  distinctObservations: number;
  entries: CountEntry[];
  byPosition: PositionFrequency[];
}

export interface SampleWarning {
  sampleSize: number;
  reliable: boolean;
  message: string | null;
}

export function sampleWarning(
  sampleSize: number,
  threshold = 30,
): SampleWarning {
  if (sampleSize < threshold) {
    return {
      sampleSize,
      reliable: false,
      message: `ขนาดตัวอย่างเพียง ${sampleSize} งวด อาจไม่เพียงพอต่อการสรุปผล`,
    };
  }
  return { sampleSize, reliable: true, message: null };
}

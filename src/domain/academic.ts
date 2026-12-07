const BEIJING_OFFSET_MS = 8 * 3600 * 1000;

export interface TimetableCourse {
  name: string;
  teacher: string;
  classroom: string;
  dayOfWeek: number;
  startPeriod: number;
  endPeriod: number;
  periods: string;
  weeks: string;
}

export interface TimetableWeek {
  week: number;
  /** 该周的日期（含星期几），来自接口的 date 数组 */
  dates: Array<{ weekday: string; date: string }>;
  courses: TimetableCourse[];
}

/**
 * 是否属于「参考时间所在的高校学期」（移植 `SemesterUtils.isCurrentSemester`
 * 中不依赖课表的分支）：
 *   秋季学期：当年 8/1 ~ 次年 2/15
 *   春季学期：当年 2/16 ~ 当年 7/31
 */
export function isCurrentSemester(epochMs: number, referenceMs: number = Date.now()): boolean {
  const ref = new Date(referenceMs + BEIJING_OFFSET_MS);
  const year = ref.getUTCFullYear();
  const month = ref.getUTCMonth() + 1;
  const day = ref.getUTCDate();

  const boundary = (
    y: number,
    m: number,
    d: number,
    hour = 0,
    minute = 0,
    second = 0,
  ): number => Date.UTC(y, m - 1, d, hour, minute, second) - BEIJING_OFFSET_MS;

  if (month >= 8 || month === 1 || (month === 2 && day <= 15)) {
    const startYear = month <= 2 ? year - 1 : year;
    const start = boundary(startYear, 8, 1);
    const end = boundary(startYear + 1, 2, 15, 23, 59, 59);
    return epochMs >= start && epochMs <= end;
  }

  const start = boundary(year, 2, 16);
  const end = boundary(year, 7, 31, 23, 59, 59);
  return epochMs >= start && epochMs <= end;
}

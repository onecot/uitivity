/**
 * Pure calendar helpers for the events calendar view. Nothing here imports
 * React or the API types, so the functions can be checked with a plain Node
 * script (`frontend/scripts/check-calendar.ts`).
 *
 * Every event day is derived in Vietnam time (Asia/Ho_Chi_Minh, UTC+7, no DST):
 * an event that starts at 23:30 UTC belongs to the next Vietnamese day, and an
 * event that runs past midnight belongs to the day it starts.
 */

export const CALENDAR_TIME_ZONE = "Asia/Ho_Chi_Minh";

const dayKeyFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: CALENDAR_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const monthLabelFormatter = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "UTC",
  month: "long",
  year: "numeric",
});

const weekdayFormatter = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "UTC",
  weekday: "short",
});

const dayHeadingFormatter = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "UTC",
  weekday: "long",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/** `2026-12` for a year and a 1-based month. */
export function monthKey(year: number, month: number): string {
  return `${year}-${pad(month)}`;
}

/** `2026-12-01` for a calendar day, without any timezone conversion. */
export function dateKey(year: number, month: number, day: number): string {
  return `${year}-${pad(month)}-${pad(day)}`;
}

/** ISO instant -> `YYYY-MM-DD` in Vietnam time. */
export function vietnamDateKey(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const parts = dayKeyFormatter.formatToParts(date);
  const part = (type: "day" | "month" | "year") =>
    parts.find((item) => item.type === type)?.value ?? "00";

  return `${part("year")}-${part("month")}-${part("day")}`;
}

/** ISO instant -> `YYYY-MM` in Vietnam time, the key stored in the URL. */
export function vietnamMonthKey(value: string | Date = new Date()): string {
  return vietnamDateKey(value).slice(0, 7);
}

export type YearMonth = { year: number; month: number };

/** Reads `YYYY-MM` from the URL; anything else falls back to `fallback`. */
export function parseMonthKey(value: string | null | undefined, fallback: YearMonth): YearMonth {
  const match = /^(\d{4})-(\d{2})$/.exec(value?.trim() ?? "");

  if (!match) {
    return fallback;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);

  if (!Number.isInteger(year) || month < 1 || month > 12) {
    return fallback;
  }

  return { year, month };
}

/** Current month in Vietnam time. */
export function currentMonth(now: Date = new Date()): YearMonth {
  const [year, month] = vietnamMonthKey(now).split("-");

  return { year: Number(year), month: Number(month) };
}

/** Moves by whole months and rolls the year over at December/January. */
export function shiftMonth({ year, month }: YearMonth, delta: number): YearMonth {
  const index = year * 12 + (month - 1) + delta;

  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

/** `Tháng 11 năm 2026`. */
export function monthLabel({ year, month }: YearMonth): string {
  const label = monthLabelFormatter.format(new Date(Date.UTC(year, month - 1, 15)));

  return label.charAt(0).toUpperCase() + label.slice(1);
}

/** Monday-first weekday headers: `Thứ 2 … Thứ 7, CN`. */
export function weekdayLabels(): string[] {
  return [0, 1, 2, 3, 4, 5, 6].map((offset) =>
    weekdayFormatter.format(new Date(Date.UTC(2024, 0, 1 + offset))),
  );
}

/** `Thứ Ba, 01/12/2026` for a `YYYY-MM-DD` key. */
export function dayHeading(dateKeyValue: string): string {
  const [year, month, day] = dateKeyValue.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return dayHeadingFormatter.format(date);
}

export type MonthCell = {
  key: string;
  year: number;
  month: number;
  day: number;
  /** False for the days of the previous/next month shown to fill the grid. */
  inMonth: boolean;
};

/**
 * Monday-first grid for a month: full weeks, with the neighbouring days that
 * complete the first and last rows (4 to 6 rows).
 */
export function buildMonthGrid({ year, month }: YearMonth): MonthCell[][] {
  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const leading = (firstWeekday + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cellCount = Math.ceil((leading + daysInMonth) / 7) * 7;
  const start = Date.UTC(year, month - 1, 1 - leading);

  const cells: MonthCell[] = Array.from({ length: cellCount }, (_, index) => {
    const date = new Date(start + index * 86_400_000);
    const cellYear = date.getUTCFullYear();
    const cellMonth = date.getUTCMonth() + 1;
    const day = date.getUTCDate();

    return {
      key: dateKey(cellYear, cellMonth, day),
      year: cellYear,
      month: cellMonth,
      day,
      inMonth: cellMonth === month && cellYear === year,
    };
  });

  const weeks: MonthCell[][] = [];

  for (let index = 0; index < cells.length; index += 7) {
    weeks.push(cells.slice(index, index + 7));
  }

  return weeks;
}

type StartTimeEvent = { startTime: string };

/**
 * Groups events by their Vietnamese start day and sorts each day by start time.
 * An event that crosses midnight stays on the day it starts.
 */
export function groupByDay<T extends StartTimeEvent>(events: readonly T[]): Map<string, T[]> {
  const days = new Map<string, T[]>();

  for (const event of events) {
    const key = vietnamDateKey(event.startTime);

    if (!key) {
      continue;
    }

    const bucket = days.get(key);

    if (bucket) {
      bucket.push(event);
    } else {
      days.set(key, [event]);
    }
  }

  for (const bucket of days.values()) {
    bucket.sort((a, b) => a.startTime.localeCompare(b.startTime));
  }

  return days;
}

/**
 * True when the event already finished. Without an end time the same two hour
 * estimate the API uses for `phase` is applied.
 */
export function hasEnded(
  event: { startTime: string; endTime?: string | null },
  now: Date = new Date(),
): boolean {
  const start = new Date(event.startTime);
  const end = event.endTime
    ? new Date(event.endTime)
    : new Date(start.getTime() + 2 * 60 * 60 * 1000);

  return !Number.isNaN(end.getTime()) && end.getTime() < now.getTime();
}

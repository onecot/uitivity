const TIME_ZONE = "Asia/Ho_Chi_Minh";

const dayFormatter = new Intl.DateTimeFormat("vi-VN", {
  timeZone: TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

const timeFormatter = new Intl.DateTimeFormat("vi-VN", {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

function dayKey(date: Date): string {
  return dayFormatter.format(date);
}

export function isAllDayEvent(startIso: string, endIso?: string | null): boolean {
  if (!endIso) {
    return false;
  }
  return (
    timeFormatter.format(new Date(startIso)) === "00:00" &&
    timeFormatter.format(new Date(endIso)) === "23:59"
  );
}

/** `01/12/2026 · 08:00 – 10:00`; only the start when the end is unknown. */
export function formatEventTime(startIso: string, endIso?: string | null): string {
  const start = new Date(startIso);

  if (!endIso) {
    return `${dayKey(start)} · ${timeFormatter.format(start)}`;
  }

  const end = new Date(endIso);
  const sameDay = dayKey(start) === dayKey(end);
  const startTimeText = timeFormatter.format(start);
  const endTimeText = timeFormatter.format(end);

  if (isAllDayEvent(startIso, endIso)) {
    return sameDay ? `${dayKey(start)} · Cả ngày` : `${dayKey(start)} – ${dayKey(end)} · Cả ngày`;
  }

  return `${dayKey(start)} · ${startTimeText} – ${
    sameDay ? endTimeText : `${dayKey(end)} ${endTimeText}`
  }`;
}

/** `01/12/2026 · 17:00` for a deadline or a check-in timestamp. */
export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  return `${dayKey(date)} · ${timeFormatter.format(date)}`;
}

export function formatPoints(points: number): string {
  return `+${points} điểm`;
}

export function formatSeats(seatsLeft: number, isFull: boolean): string {
  if (isFull) {
    return "Hết chỗ";
  }
  return `Còn ${seatsLeft} chỗ`;
}

/** `08:00` in Vietnam time, for compact calendar labels. */
export function formatTime(iso: string): string {
  return timeFormatter.format(new Date(iso));
}

/** `08:00` in Vietnam time, or `Cả ngày` for 00:00–23:59 events. */
export function formatCompactTime(startIso: string, endIso?: string | null): string {
  return isAllDayEvent(startIso, endIso) ? "Cả ngày" : formatTime(startIso);
}

/** `01/12/2026` for a point-history row. */
export function formatDate(iso: string): string {
  return dayKey(new Date(iso));
}

const inputFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** ISO instant -> `YYYY-MM-DDTHH:mm` in Vietnam time, for datetime-local inputs. */
export function toVietnamInputValue(iso: string): string {
  const parts = inputFormatter.formatToParts(new Date(iso));
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${value("year")}-${value("month")}-${value("day")}T${value("hour")}:${value("minute")}`;
}

const VIETNAM_OFFSET = "+07:00";

/**
 * `YYYY-MM-DDTHH:mm` is interpreted as Vietnam time (UTC+7, no DST) and
 * converted to an ISO instant, so the payload never depends on the browser's
 * timezone.
 */
export function fromVietnamInput(value: string): string | null {
  if (!value) {
    return null;
  }
  const date = new Date(`${value}:00${VIETNAM_OFFSET}`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** "03/12" — date chip on cards and landing rails. */
export function formatDayMonth(iso: string): string {
  const parts = new Intl.DateTimeFormat("vi-VN", {
    timeZone: TIME_ZONE,
    day: "2-digit",
    month: "2-digit",
  }).formatToParts(new Date(iso));
  const day = parts.find((part) => part.type === "day")?.value ?? "";
  const month = parts.find((part) => part.type === "month")?.value ?? "";
  return `${day}/${month}`;
}

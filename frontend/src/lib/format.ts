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

/** `01/12/2026 · 08:00 – 10:00`, with the end date when it spills over. */
export function formatEventTime(startIso: string, endIso: string): string {
  const start = new Date(startIso);
  const end = new Date(endIso);
  const sameDay = dayKey(start) === dayKey(end);

  return `${dayKey(start)} · ${timeFormatter.format(start)} – ${
    sameDay ? timeFormatter.format(end) : `${dayKey(end)} ${timeFormatter.format(end)}`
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

/** `2026-1` → `HK1 2026–2027`. */
export function formatSemester(semester: string): string {
  const [yearText, term] = semester.split("-");
  const year = Number(yearText);

  if (!Number.isInteger(year) || (term !== "1" && term !== "2")) {
    return semester;
  }

  return `HK${term} ${year}–${year + 1}`;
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

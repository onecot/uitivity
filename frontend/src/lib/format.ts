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

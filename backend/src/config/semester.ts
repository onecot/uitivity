/**
 * Academic semesters in Vietnam time.
 *
 * The rule uses the event's start instant as observed in Asia/Ho_Chi_Minh, not
 * the server's local clock and not the UTC date: a 2026-08-01 00:00 Vietnam
 * event is still 2026-07-31 in UTC but already belongs to semester 2026-1.
 *
 * August-December belongs to `<year>-1`; January-July to `<year-1>-2`.
 */
export const VIETNAM_TIME_ZONE = "Asia/Ho_Chi_Minh";

const vietnamCalendar = new Intl.DateTimeFormat("en-US", {
  timeZone: VIETNAM_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
});

export function semesterFor(instant: Date): string {
  const parts = vietnamCalendar.formatToParts(instant);
  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value);

  if (!Number.isInteger(year) || !Number.isInteger(month)) {
    throw new Error("Could not resolve the Vietnam calendar month");
  }

  return month >= 8 ? `${year}-1` : `${year - 1}-2`;
}

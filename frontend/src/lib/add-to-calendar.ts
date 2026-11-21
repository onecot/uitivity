/**
 * "Add to calendar" helpers. Both outputs are built in the browser from the
 * event already on screen: no Google API, no OAuth, no extra request.
 *
 * The functions are pure (the origin is passed in) so they can be checked with
 * `frontend/scripts/check-add-to-calendar.ts`.
 */

/** Everything both formats need; `ApiEvent` and `MyRegistrationEvent` fit. */
export type CalendarEventInput = {
  id: number;
  name: string;
  startTime: string;
  endTime?: string | null;
  location: string;
  speaker?: string | null;
  organizer: { name: string };
};

const MAX_URL_LENGTH = 1800;
const FALLBACK_DURATION_MS = 60 * 60 * 1000;

/** `2026-12-01T12:00:00.000Z` -> `20261201T120000Z`. */
export function toUtcStamp(iso: string): string {
  const date = new Date(iso);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/** Start and end stamps in UTC; a missing or invalid end becomes start + 1h. */
export function eventStamps(event: CalendarEventInput): { start: string; end: string } {
  const start = new Date(event.startTime);
  const startMs = Number.isNaN(start.getTime()) ? Date.now() : start.getTime();
  const endMs = event.endTime ? new Date(event.endTime).getTime() : Number.NaN;
  const safeEnd = Number.isNaN(endMs) || endMs <= startMs ? startMs + FALLBACK_DURATION_MS : endMs;

  return {
    start: new Date(startMs).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""),
    end: new Date(safeEnd).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""),
  };
}

export function eventPageUrl(event: CalendarEventInput, origin: string): string {
  return `${origin.replace(/\/$/, "")}/events/${event.id}`;
}

/** One short description line plus the event link. */
export function eventDetails(event: CalendarEventInput, origin: string): string {
  const parts = [`Tổ chức bởi ${event.organizer.name}`];

  if (event.speaker) {
    parts.push(`Diễn giả: ${event.speaker}`);
  }

  return `${parts.join(" · ")}\n${eventPageUrl(event, origin)}`;
}

function templateUrl(event: CalendarEventInput, details: string): string {
  const { start, end } = eventStamps(event);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.name,
    dates: `${start}/${end}`,
    location: event.location,
    details,
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/**
 * Google Calendar template link. The description is shortened when the whole
 * URL would pass ~1800 characters, but the link to the event page is kept.
 */
export function buildGoogleCalendarUrl(event: CalendarEventInput, origin: string): string {
  const details = eventDetails(event, origin);
  const url = templateUrl(event, details);

  if (url.length <= MAX_URL_LENGTH) {
    return url;
  }

  const [intro, link] = details.split("\n");
  let keep = intro.length;

  for (let attempt = 0; attempt < 30 && keep > 0; attempt += 1) {
    keep = Math.max(0, keep - 40);
    const trimmedIntro = intro.slice(0, keep).trimEnd();
    const candidate = templateUrl(
      event,
      `${trimmedIntro}${trimmedIntro ? "…" : ""}\n${link}`,
    );

    if (candidate.length <= MAX_URL_LENGTH) {
      return candidate;
    }
  }

  // A pathological name cannot fit even with an empty description, so the
  // text and location are shortened too; normal content never reaches this.
  return templateUrl(
    { ...event, name: clamp(event.name, 160), location: clamp(event.location, 120) },
    link,
  );
}

/** Last-resort shortening for names so long that no description fits. */
function clamp(value: string, max: number): string {
  return value.length <= max ? value : `${value.slice(0, max - 1)}…`;
}

/** ICS text escaping: backslash first, then separators, then line breaks. */
export function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r\n|\r|\n/g, "\\n");
}

/** `uitivity-workshop-git-github-1.ics` — ASCII only, safe on every OS. */
export function icsFileName(event: CalendarEventInput): string {
  const slug = event.name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);

  return `uitivity-${slug || "su-kien"}-${event.id}.ics`;
}

/** A single-event VCALENDAR with a reminder one hour before the start. */
export function buildIcsFile(
  event: CalendarEventInput,
  origin: string,
  now: Date = new Date(),
): string {
  const { start, end } = eventStamps(event);
  const details = eventDetails(event, origin);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//UITivity//Events//VI",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:event-${event.id}@uitivity.id.vn`,
    `DTSTAMP:${toUtcStamp(now.toISOString())}`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${escapeIcsText(event.name)}`,
    `LOCATION:${escapeIcsText(event.location)}`,
    `DESCRIPTION:${escapeIcsText(details)}`,
    `URL:${eventPageUrl(event, origin)}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeIcsText(event.name)}`,
    "TRIGGER:-PT1H",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];

  return `${lines.join("\r\n")}\r\n`;
}

/** Downloads the .ics through a Blob; nothing leaves the browser. */
export function downloadIcsFile(
  event: CalendarEventInput,
  origin: string,
  documentRef: Document = document,
): void {
  const blob = new Blob([buildIcsFile(event, origin)], {
    type: "text/calendar;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const anchor = documentRef.createElement("a");

  anchor.href = url;
  anchor.download = icsFileName(event);
  anchor.rel = "noopener";
  documentRef.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

/**
 * Plain Node check for the "add to calendar" helpers (no test framework).
 * Run: `node frontend/scripts/check-add-to-calendar.ts`.
 */
import assert from "node:assert/strict";
import {
  buildGoogleCalendarUrl,
  buildIcsFile,
  escapeIcsText,
  eventStamps,
  icsFileName,
  toUtcStamp,
  type CalendarEventInput,
} from "../src/lib/add-to-calendar.ts";

const ORIGIN = "https://uitivity.id.vn";

const baseEvent: CalendarEventInput = {
  id: 7,
  name: "Workshop Git & GitHub",
  startTime: "2026-12-01T12:00:00.000Z",
  endTime: "2026-12-01T14:00:00.000Z",
  location: "Phòng B1.02",
  speaker: "Thầy Nguyễn Văn A",
  organizer: { name: "CLB Lập trình Web – WebDev Studios" },
};

function paramsOf(url: string): URLSearchParams {
  return new URL(url).searchParams;
}

const checks: Array<[string, () => void]> = [
  [
    "19:00 in Vietnam becomes 120000Z",
    () => {
      const url = buildGoogleCalendarUrl(
        { ...baseEvent, startTime: "2026-12-01T12:00:00.000Z", endTime: "2026-12-01T14:00:00.000Z" },
        ORIGIN,
      );
      assert.equal(paramsOf(url).get("dates"), "20261201T120000Z/20261201T140000Z");
      assert.equal(paramsOf(url).get("action"), "TEMPLATE");
      assert.ok(url.startsWith("https://calendar.google.com/calendar/render?"));
      assert.equal(paramsOf(url).get("text"), "Workshop Git & GitHub");
      assert.equal(paramsOf(url).get("location"), "Phòng B1.02");
    },
  ],
  [
    "a missing end time becomes start + 1 hour",
    () => {
      const stamps = eventStamps({ ...baseEvent, endTime: null });
      assert.equal(stamps.start, "20261201T120000Z");
      assert.equal(stamps.end, "20261201T130000Z");
    },
  ],
  [
    "Vietnamese text, &, #, quotes and newlines survive encoding",
    () => {
      const event: CalendarEventInput = {
        ...baseEvent,
        name: 'Lễ "khai mạc" & giao lưu #1',
        location: "Hội trường A, Toà nhà & sân #3",
        speaker: null,
        organizer: { name: "Khoa Khoa học Máy tính" },
      };
      const params = paramsOf(buildGoogleCalendarUrl(event, ORIGIN));
      assert.equal(params.get("text"), event.name);
      assert.equal(params.get("location"), event.location);
      assert.equal(
        params.get("details"),
        `Tổ chức bởi Khoa Khoa học Máy tính\nhttps://uitivity.id.vn/events/7`,
      );

      const multiLine = paramsOf(
        buildGoogleCalendarUrl({ ...event, name: "Dòng một\nDòng hai" }, ORIGIN),
      );
      assert.equal(multiLine.get("text"), "Dòng một\nDòng hai");
    },
  ],
  [
    "a very long name keeps the URL under ~1800 characters and keeps the link",
    () => {
      const event: CalendarEventInput = {
        ...baseEvent,
        name: "Sự kiện rất dài ".repeat(200),
        location: "Phòng ".concat("Rất dài ".repeat(100)),
      };
      const url = buildGoogleCalendarUrl(event, ORIGIN);
      const details = paramsOf(url).get("details") ?? "";

      assert.ok(url.length <= 1800, `URL was ${url.length} characters`);
      assert.ok(details.includes(`${ORIGIN}/events/7`), "the event link must survive");
      // Only pathological names are shortened, and they keep their prefix.
      assert.ok(event.name.startsWith((paramsOf(url).get("text") ?? "").replace(/…$/, "")));
    },
  ],
  [
    "the .ics file uses CRLF and escapes separators",
    () => {
      const ics = buildIcsFile(
        { ...baseEvent, name: "Họp, bàn; kế hoạch", location: "Phòng A, tầng 2; cửa sau" },
        ORIGIN,
        new Date("2026-11-22T00:00:00.000Z"),
      );

      assert.ok(!/[^\r]\n/.test(ics), "every line must end with CRLF");
      assert.ok(ics.endsWith("\r\n"));
      assert.ok(ics.includes("SUMMARY:Họp\\, bàn\\; kế hoạch"));
      assert.ok(ics.includes("LOCATION:Phòng A\\, tầng 2\\; cửa sau"));
      assert.ok(ics.includes("DTSTART:20261201T120000Z"));
      assert.ok(ics.includes("DTEND:20261201T140000Z"));
      assert.ok(ics.includes("DTSTAMP:20261122T000000Z"));
      assert.ok(ics.includes("TRIGGER:-PT1H"));
      assert.ok(ics.includes("BEGIN:VALARM") && ics.includes("END:VALARM"));
      assert.ok(ics.includes("URL:https://uitivity.id.vn/events/7"));
    },
  ],
  [
    "newlines in an .ics description become \\n escapes",
    () => {
      assert.equal(escapeIcsText("a\nb\r\nc"), "a\\nb\\nc");
      assert.equal(escapeIcsText("a\\b"), "a\\\\b");
    },
  ],
  [
    "the .ics UID is stable for an event",
    () => {
      const first = buildIcsFile(baseEvent, ORIGIN);
      const second = buildIcsFile(baseEvent, ORIGIN);
      assert.ok(first.includes("UID:event-7@uitivity.id.vn"));
      assert.equal(
        first.split("\r\n").find((line) => line.startsWith("UID:")),
        second.split("\r\n").find((line) => line.startsWith("UID:")),
      );
    },
  ],
  [
    "the file name is ASCII-only",
    () => {
      const name = icsFileName({ ...baseEvent, name: "Lễ hội Đông – UIT 2026" });
      assert.equal(name, "uitivity-le-hoi-dong-uit-2026-7.ics");
      assert.ok(/^[\x20-\x7e]+$/.test(name));
    },
  ],
  [
    "invalid instants are handled without throwing",
    () => {
      assert.equal(toUtcStamp("not-a-date"), "");
      const stamps = eventStamps({ ...baseEvent, startTime: "not-a-date", endTime: "also-bad" });
      assert.ok(/^\d{8}T\d{6}Z$/.test(stamps.start));
      assert.ok(/^\d{8}T\d{6}Z$/.test(stamps.end));
    },
  ],
];

let failed = 0;

for (const [name, run] of checks) {
  try {
    run();
    console.log(`ok   ${name}`);
  } catch (error) {
    failed += 1;
    console.log(`FAIL ${name}`);
    console.log(error instanceof Error ? error.message : error);
  }
}

console.log(`\n${checks.length - failed}/${checks.length} checks passed`);
if (failed > 0) {
  process.exit(1);
}

/**
 * Plain Node check for the pure calendar helpers (no test framework added).
 * Run: `node frontend/scripts/check-calendar.ts` (Node 22.18+ strips types).
 */
import assert from "node:assert/strict";
import {
  buildMonthGrid,
  currentMonth,
  groupByDay,
  hasEnded,
  monthKey,
  monthLabel,
  parseMonthKey,
  shiftMonth,
  vietnamDateKey,
  weekdayLabels,
} from "../src/lib/calendar.ts";

const checks: Array<[string, () => void]> = [
  [
    "23:30 UTC on 30 Nov is 1 Dec in Vietnam",
    () => assert.equal(vietnamDateKey("2026-11-30T23:30:00Z"), "2026-12-01"),
  ],
  [
    "16:59 UTC on 30 Nov is still 30 Nov in Vietnam",
    () => assert.equal(vietnamDateKey("2026-11-30T16:59:00Z"), "2026-11-30"),
  ],
  [
    "17:00 UTC on 30 Nov is already 1 Dec in Vietnam",
    () => assert.equal(vietnamDateKey("2026-11-30T17:00:00Z"), "2026-12-01"),
  ],
  [
    "an event that crosses midnight stays on its start day",
    () => {
      const days = groupByDay([
        { id: 1, startTime: "2026-12-01T16:00:00Z", endTime: "2026-12-01T18:30:00Z" },
      ]);
      assert.deepEqual([...days.keys()], ["2026-12-01"]);
    },
  ],
  [
    "February 2028 (leap year) has 29 days and 2027 has 28",
    () => {
      const keys = (year: number) =>
        buildMonthGrid({ year, month: 2 })
          .flat()
          .filter((cell) => cell.inMonth).length;
      assert.equal(keys(2028), 29);
      assert.equal(keys(2027), 28);
    },
  ],
  [
    "a month starting on Sunday fills the first row from the previous Monday",
    () => {
      const grid = buildMonthGrid({ year: 2026, month: 2 });
      assert.equal(grid[0][0].key, "2026-01-26");
      assert.equal(grid[0][6].key, "2026-02-01");
      assert.equal(grid[0][6].inMonth, true);
      assert.equal(grid[0][0].inMonth, false);
    },
  ],
  [
    "December rolls into January of the next year",
    () => {
      assert.deepEqual(shiftMonth({ year: 2026, month: 12 }, 1), { year: 2027, month: 1 });
      assert.deepEqual(shiftMonth({ year: 2026, month: 1 }, -1), { year: 2025, month: 12 });
      assert.deepEqual(shiftMonth({ year: 2026, month: 3 }, -14), { year: 2025, month: 1 });
    },
  ],
  [
    "every grid row is a full week and covers all month days",
    () => {
      for (let month = 1; month <= 12; month += 1) {
        const grid = buildMonthGrid({ year: 2026, month });
        assert.equal(grid.length * 7, grid.flat().length);
        assert.ok(grid.every((week) => week.length === 7));
        assert.equal(grid.flat().filter((cell) => cell.inMonth).length, new Date(Date.UTC(2026, month, 0)).getUTCDate());
      }
    },
  ],
  [
    "events are sorted inside a day",
    () => {
      const days = groupByDay([
        { id: 1, startTime: "2026-12-02T09:00:00Z" },
        { id: 2, startTime: "2026-12-02T01:00:00Z" },
      ]);
      assert.deepEqual(
        days.get("2026-12-02")?.map((event) => event.id),
        [2, 1],
      );
    },
  ],
  [
    "URL month keys parse strictly and fall back safely",
    () => {
      assert.deepEqual(parseMonthKey("2026-07", { year: 2000, month: 1 }), { year: 2026, month: 7 });
      assert.deepEqual(parseMonthKey("2026-13", { year: 2000, month: 1 }), { year: 2000, month: 1 });
      assert.deepEqual(parseMonthKey("junk", { year: 2000, month: 1 }), { year: 2000, month: 1 });
      assert.deepEqual(parseMonthKey(null, { year: 2000, month: 1 }), { year: 2000, month: 1 });
      assert.equal(monthKey(2026, 7), "2026-07");
    },
  ],
  [
    "Vietnamese labels come from Intl",
    () => {
      assert.equal(monthLabel({ year: 2026, month: 11 }), "Tháng 11 năm 2026");
      assert.deepEqual(weekdayLabels(), ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "CN"]);
    },
  ],
  [
    "current month is read in Vietnam time",
    () => {
      assert.deepEqual(currentMonth(new Date("2026-11-30T18:00:00Z")), { year: 2026, month: 12 });
      assert.deepEqual(currentMonth(new Date("2026-11-30T16:00:00Z")), { year: 2026, month: 11 });
    },
  ],
  [
    "past events are detected by their end instant",
    () => {
      const now = new Date("2026-12-02T00:00:00Z");
      assert.equal(hasEnded({ endTime: "2026-12-01T17:00:00Z" }, now), true);
      assert.equal(hasEnded({ endTime: "2026-12-02T01:00:00Z" }, now), false);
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

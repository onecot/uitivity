/**
 * Plain Node check for the notification copy helpers.
 * Run: `node frontend/scripts/check-notifications.ts`.
 */
import assert from "node:assert/strict";
import { changeSummary, reminderLeadLabel, unreadLabel } from "../src/lib/notifications.ts";

const checks: Array<[string, () => void]> = [
  [
    "reminder lead reads in minutes, hours and days",
    () => {
      assert.equal(reminderLeadLabel(30 * 60 * 1000), "Bắt đầu sau 30 phút");
      assert.equal(reminderLeadLabel(5 * 60 * 60 * 1000), "Bắt đầu sau 5 giờ");
      assert.equal(reminderLeadLabel(3 * 24 * 60 * 60 * 1000), "Bắt đầu sau 3 ngày");
    },
  ],
  [
    "a cancellation is one plain sentence",
    () => {
      assert.match(changeSummary({ type: "CANCELLED" } as never), /đã huỷ/);
    },
  ],
  [
    "a reschedule shows the new time and the new place",
    () => {
      const text = changeSummary({
        type: "RESCHEDULED",
        oldStart: "2026-12-12T13:00:00.000Z",
        newStart: "2026-12-13T01:00:00.000Z",
        oldLocation: "Hội trường A",
        newLocation: "Phòng B4.1",
      } as never);
      assert.match(text, /dời từ/);
      assert.match(text, /sang/);
      assert.match(text, /Phòng B4\.1/);
    },
  ],
  [
    "the unread label is a sentence, never a bare number",
    () => {
      assert.equal(unreadLabel(0), "Không có thông báo mới");
      assert.equal(unreadLabel(3), "3 thông báo mới");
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

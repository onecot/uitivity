import { semesterFor } from "../src/config/semester.ts";

describe("semesterFor", () => {
  it("switches semester at the Vietnam month boundary", () => {
    // 2026-07-31 23:59 Asia/Ho_Chi_Minh
    expect(semesterFor(new Date("2026-07-31T16:59:00.000Z"))).toBe("2025-2");
    // 2026-08-01 00:00 Asia/Ho_Chi_Minh
    expect(semesterFor(new Date("2026-07-31T17:00:00.000Z"))).toBe("2026-1");
    // 2026-12-31 23:59 Asia/Ho_Chi_Minh
    expect(semesterFor(new Date("2026-12-31T16:59:00.000Z"))).toBe("2026-1");
    // 2027-01-01 00:00 Asia/Ho_Chi_Minh
    expect(semesterFor(new Date("2026-12-31T17:00:00.000Z"))).toBe("2026-2");
  });

  it("uses the Vietnam date even when the UTC date is still the previous day", () => {
    const augustFirstInVietnam = new Date("2026-07-31T17:00:00.000Z");
    expect(augustFirstInVietnam.getUTCMonth()).toBe(6); // July in UTC
    expect(semesterFor(augustFirstInVietnam)).toBe("2026-1");

    const januaryFirstInVietnam = new Date("2026-12-31T17:00:00.000Z");
    expect(januaryFirstInVietnam.getUTCFullYear()).toBe(2026); // still 2026 in UTC
    expect(semesterFor(januaryFirstInVietnam)).toBe("2026-2");
  });
});

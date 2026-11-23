import {
  decideImportAction,
  describeIssues,
  estimateEndTime,
  importRecordSchema,
  mapRecordToRow,
  sameListedRow,
  vietnamLocalToUtc,
  type ExistingListedRow,
  type ImportRecord,
} from "../src/services/listed-event-import.ts";

const baseRecord: ImportRecord = {
  title: "Seminar kiểm thử",
  organizerUnit: "Khoa Khoa học Máy tính",
  organizerUnitSlug: "khoa-khoa-hoc-may-tinh",
  partnerName: null,
  startsAtLocal: "2026-11-25T09:30",
  endsAtLocal: "2026-11-25T11:00",
  format: "OFFLINE",
  location: "Phòng C110",
  speaker: "Nguyễn Văn A",
  description: "Một buổi seminar dùng cho kiểm thử.",
  sourceUrl: "https://forum.uit.edu.vn/t/kiem-thu/1",
  registrationUrl: null,
  coverImageUrl: null,
  retrievedAt: "2026-11-22T10:00:00+07:00",
  status: "UPCOMING",
  confidence: "HIGH",
  notes: "",
  sourceChannel: "OFFICIAL_SITE",
};

function withOverrides(overrides: Partial<ImportRecord>): ImportRecord {
  return { ...baseRecord, ...overrides };
}

describe("vietnamLocalToUtc", () => {
  it("converts 19:30 Vietnam time to 12:30 UTC", () => {
    expect(vietnamLocalToUtc("2026-11-25T19:30").toISOString()).toBe("2026-11-25T12:30:00.000Z");
  });

  it("keeps 00:30 Vietnam time on the previous UTC day", () => {
    expect(vietnamLocalToUtc("2026-12-02T00:30").toISOString()).toBe("2026-12-01T17:30:00.000Z");
  });
});

describe("estimateEndTime", () => {
  it("adds two hours when the announcement has no end time", () => {
    const start = vietnamLocalToUtc("2026-11-25T09:30");
    expect(estimateEndTime(start).toISOString()).toBe("2026-11-25T04:30:00.000Z");
  });
});

describe("importRecordSchema", () => {
  it("accepts a complete record", () => {
    expect(importRecordSchema.safeParse(baseRecord).success).toBe(true);
  });

  it("rejects a sourceUrl on a domain other than uit.edu.vn", () => {
    for (const sourceUrl of [
      "https://www.facebook.com/UIT.Fanpage/posts/pfbid-test",
      "https://forum.example.com/t/post/1",
    ]) {
      const result = importRecordSchema.safeParse(withOverrides({ sourceUrl }));
      expect(result.success).toBe(false);
      expect(describeIssues(result.error!)).toEqual(
        expect.arrayContaining([expect.stringContaining("sourceUrl")]),
      );
    }
  });

  it("rejects a cover image on another domain", () => {
    const result = importRecordSchema.safeParse(
      withOverrides({ coverImageUrl: "https://cdn.example.com/poster.jpg" }),
    );
    expect(result.success).toBe(false);
    expect(describeIssues(result.error!)).toEqual(
      expect.arrayContaining([expect.stringContaining("coverImageUrl")]),
    );
  });

  it("rejects a cover image that is not https even on the UIT domain", () => {
    const result = importRecordSchema.safeParse(
      withOverrides({ coverImageUrl: "http://uit.edu.vn/poster.jpg" }),
    );
    expect(result.success).toBe(false);
  });

  it("rejects http and a wrong image extension", () => {
    expect(
      importRecordSchema.safeParse(withOverrides({ coverImageUrl: "http://uit.edu.vn/a.jpg" })).success,
    ).toBe(false);
    expect(
      importRecordSchema.safeParse(withOverrides({ coverImageUrl: "https://uit.edu.vn/a.gif" })).success,
    ).toBe(false);
  });

  it("rejects an email or a phone number in any text field", () => {
    expect(
      importRecordSchema.safeParse(withOverrides({ description: "Liên hệ abc@uit.edu.vn" })).success,
    ).toBe(false);
    expect(
      importRecordSchema.safeParse(withOverrides({ notes: "Hotline 0901234567" })).success,
    ).toBe(false);
  });

  it("rejects a malformed date and a date that does not exist", () => {
    expect(importRecordSchema.safeParse(withOverrides({ startsAtLocal: "25/11/2026 09:30" })).success).toBe(
      false,
    );
    expect(importRecordSchema.safeParse(withOverrides({ startsAtLocal: "2026-02-31T09:30" })).success).toBe(
      false,
    );
  });

  it("rejects an end time before the start", () => {
    expect(
      importRecordSchema.safeParse(
        withOverrides({ startsAtLocal: "2026-11-25T10:00", endsAtLocal: "2026-11-25T09:00" }),
      ).success,
    ).toBe(false);
  });

  it("rejects an unknown source channel", () => {
    expect(
      importRecordSchema.safeParse(
        withOverrides({ sourceChannel: "BLOG" as unknown as ImportRecord["sourceChannel"] }),
      ).success,
    ).toBe(false);
  });
});

describe("mapRecordToRow", () => {
  it("fills the LISTED columns and the unused booking fields", () => {
    const row = mapRecordToRow(baseRecord);

    expect(row.name).toBe("Seminar kiểm thử");
    expect(row.startTime.toISOString()).toBe("2026-11-25T02:30:00.000Z");
    expect(row.endTime?.toISOString()).toBe("2026-11-25T04:00:00.000Z");
    expect(row.registrationDeadline.getTime()).toBe(row.startTime.getTime());
    expect(row.capacity).toBeNull();
    expect(row.trainingPoints).toBe(0);
    expect(row.status).toBe("PUBLISHED");
    expect(row.listingType).toBe("LISTED");
    expect(row.sourceChannel).toBe("OFFICIAL_SITE");
    expect(row.sourceCheckedAt.toISOString()).toBe("2026-11-22T03:00:00.000Z");
  });

  it("keeps a null end time when the announcement has none", () => {
    const row = mapRecordToRow(withOverrides({ endsAtLocal: null }));
    expect(row.endTime).toBeNull();
    expect(row.startTime.toISOString()).toBe("2026-11-25T02:30:00.000Z");
  });

  it("treats two sessions of one post as two different rows", () => {
    const first = mapRecordToRow(baseRecord);
    const second = mapRecordToRow(withOverrides({ startsAtLocal: "2026-11-26T09:30" }));
    expect(first.sourceUrl).toBe(second.sourceUrl);
    expect(first.startTime.getTime()).not.toBe(second.startTime.getTime());
  });
});

describe("decideImportAction", () => {
  const row = mapRecordToRow(baseRecord);

  function existingFrom(current: ReturnType<typeof mapRecordToRow>): ExistingListedRow {
    return { id: 42, ...current };
  }

  it("creates a row when nothing matches", () => {
    expect(decideImportAction(null, row).action).toBe("create");
  });

  it("leaves an identical LISTED row alone, so a second run writes nothing", () => {
    const existing = existingFrom(mapRecordToRow(baseRecord));
    expect(sameListedRow(existing, row)).toBe(true);
    expect(decideImportAction(existing, row)).toEqual({ action: "unchanged", eventId: 42 });
  });

  it("updates a LISTED row when a field changed", () => {
    const existing = existingFrom(mapRecordToRow(withOverrides({ title: "Tên cũ" })));
    expect(decideImportAction(existing, row)).toEqual({ action: "update", eventId: 42 });
  });

  it("refuses a pair that belongs to a MANAGED row", () => {
    const existing = existingFrom(mapRecordToRow(baseRecord));
    const decision = decideImportAction({ ...existing, listingType: "MANAGED" }, row);
    expect(decision.action).toBe("skip");
    expect(decision.action === "skip" ? decision.reason : "").toContain("MANAGED");
  });
});

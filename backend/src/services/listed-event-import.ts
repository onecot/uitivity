/**
 * Pure helpers for importing LISTED events (public UIT announcements) into the
 * `events` table. Kept free of Prisma and filesystem access so the rules can be
 * tested directly; `prisma/import-events.ts` only adds the database work.
 *
 * A LISTED event is a curated link-out: no ticket, no check-in, no training
 * points. MANAGED events are untouched by the importer.
 */
import { z } from "zod";

/** Vietnam has a fixed offset and no daylight saving time. */
export const VIETNAM_UTC_OFFSET_MINUTES = 7 * 60;

/**
 * Two hours is only used to decide the phase of an event whose announcement
 * omits the end time; the column itself stays NULL and the UI never shows it.
 */
export const DEFAULT_LISTED_DURATION_HOURS = 2;

const LOCAL_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

function isUitHost(value: string): boolean {
  try {
    const host = new URL(value).hostname;
    return host === "uit.edu.vn" || host.endsWith(".uit.edu.vn");
  } catch {
    return false;
  }
}

function isHttps(value: string): boolean {
  return value.startsWith("https://");
}

const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/;
const PHONE = /(^|[^\d])(0\d{9,10}|\+84\d{9,10})([^\d]|$)/;

const localDateTime = z
  .string()
  .regex(LOCAL_DATE_TIME, "startsAtLocal must look like YYYY-MM-DDTHH:mm")
  .refine((value) => isRealCalendarDate(value), "Unknown calendar date");

const optionalLocalDateTime = localDateTime.nullable();

const sourceUrl = z
  .string()
  .max(500)
  .refine(isHttps, "sourceUrl must be https")
  .refine(isUitHost, "sourceUrl must be on uit.edu.vn");

const coverImageUrl = z
  .string()
  .max(500)
  .refine(isHttps, "coverImageUrl must be https")
  .refine(isUitHost, "coverImageUrl must be on uit.edu.vn")
  .refine(
    (value) => /\.(jpe?g|png|webp)$/i.test(value),
    "coverImageUrl must end with .jpg, .jpeg, .png or .webp",
  )
  .nullable();

const registrationUrl = z
  .string()
  .max(500)
  .refine(isHttps, "registrationUrl must be https")
  .nullable();

export const importRecordSchema = z
  .object({
    title: z.string().trim().min(1).max(191),
    organizerUnit: z.string().trim().min(1).max(191),
    organizerUnitSlug: z.string().trim().min(1).max(191),
    partnerName: z.string().trim().min(1).max(120).nullable(),
    startsAtLocal: localDateTime,
    endsAtLocal: optionalLocalDateTime,
    format: z.enum(["OFFLINE", "ONLINE", "HYBRID"]),
    location: z.string().trim().min(1).max(191),
    speaker: z.string().trim().min(1).max(191).nullable(),
    description: z.string().trim().min(1).max(10_000),
    sourceUrl,
    registrationUrl,
    coverImageUrl,
    retrievedAt: z.string().datetime({ offset: true }),
    status: z.enum(["UPCOMING", "RECENT_PAST"]),
    confidence: z.enum(["HIGH", "MEDIUM", "LOW"]),
    notes: z.string().max(5_000),
    sourceChannel: z.enum(["OFFICIAL_SITE", "STUDENT_FORUM", "FACEBOOK_MANUAL"]),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.endsAtLocal !== null && value.endsAtLocal <= value.startsAtLocal) {
      context.addIssue({
        code: "custom",
        path: ["endsAtLocal"],
        message: "endsAtLocal must be after startsAtLocal",
      });
    }

    if (value.status === "RECENT_PAST" && value.confidence === "LOW") {
      context.addIssue({
        code: "custom",
        path: ["confidence"],
        message: "A LOW confidence record must be reviewed before import",
      });
    }

    for (const [key, text] of Object.entries(value)) {
      if (typeof text !== "string") {
        continue;
      }
      if (EMAIL.test(text)) {
        context.addIssue({ code: "custom", path: [key], message: "Contains an email address" });
      }
      if (PHONE.test(text)) {
        context.addIssue({ code: "custom", path: [key], message: "Contains a phone number" });
      }
    }
  });

export type ImportRecord = z.infer<typeof importRecordSchema>;

export type ListedEventRow = {
  name: string;
  description: string;
  coverUrl: string | null;
  speaker: string | null;
  startTime: Date;
  endTime: Date | null;
  location: string;
  registrationDeadline: Date;
  capacity: number | null;
  trainingPoints: number;
  status: "PUBLISHED";
  listingType: "LISTED";
  sourceUrl: string;
  registrationUrl: string | null;
  partnerName: string | null;
  sourceChannel: ImportRecord["sourceChannel"];
  sourceCheckedAt: Date;
};

function isRealCalendarDate(value: string): boolean {
  const [datePart, timePart] = value.split("T");
  if (!datePart || !timePart) {
    return false;
  }

  const [yearText, monthText, dayText] = datePart.split("-");
  const [hourText, minuteText] = timePart.split(":");
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);

  if ([year, month, day, hour, minute].some((part) => !Number.isInteger(part))) {
    return false;
  }
  const date = new Date(Date.UTC(year, month - 1, day, hour, minute));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day &&
    date.getUTCHours() === hour &&
    date.getUTCMinutes() === minute
  );
}

/**
 * `2026-11-25T09:30` (Vietnam wall clock) -> the matching UTC instant.
 * The string is interpreted at UTC+7, never in the server's locale.
 */
export function vietnamLocalToUtc(local: string): Date {
  if (!LOCAL_DATE_TIME.test(local)) {
    throw new Error(`Invalid local date time: ${local}`);
  }

  const offset = VIETNAM_UTC_OFFSET_MINUTES;
  const sign = offset >= 0 ? "+" : "-";
  const absolute = Math.abs(offset);
  const hours = String(Math.floor(absolute / 60)).padStart(2, "0");
  const minutes = String(absolute % 60).padStart(2, "0");

  return new Date(`${local}:00${sign}${hours}:${minutes}`);
}

/** End time used when the announcement does not state one. */
export function estimateEndTime(startTime: Date): Date {
  return new Date(startTime.getTime() + DEFAULT_LISTED_DURATION_HOURS * 60 * 60 * 1000);
}

/** Maps a validated record to the columns written for a LISTED event. */
export function mapRecordToRow(record: ImportRecord): ListedEventRow {
  const startTime = vietnamLocalToUtc(record.startsAtLocal);
  const endTime = record.endsAtLocal ? vietnamLocalToUtc(record.endsAtLocal) : null;

  return {
    name: record.title,
    description: record.description,
    coverUrl: record.coverImageUrl,
    speaker: record.speaker,
    startTime,
    endTime,
    location: record.location,
    // Not used for LISTED rows; the column is NOT NULL so it mirrors the start.
    registrationDeadline: startTime,
    // A listed announcement has no seat limit until its host fills one in.
    capacity: null,
    trainingPoints: 0,
    status: "PUBLISHED",
    listingType: "LISTED",
    sourceUrl: record.sourceUrl,
    registrationUrl: record.registrationUrl,
    partnerName: record.partnerName,
    sourceChannel: record.sourceChannel,
    sourceCheckedAt: new Date(record.retrievedAt),
  };
}

/** Human readable reasons for a rejected record, one per Zod issue. */
export function describeIssues(error: z.ZodError): string[] {
  return error.issues.map((issue) => {
    const path = issue.path.join(".");
    return path ? `${path}: ${issue.message}` : issue.message;
  });
}

/** The columns the importer compares and writes (organizer handled separately). */
export type ExistingListedRow = {
  id: number;
  listingType: "MANAGED" | "LISTED";
  name: string;
  description: string | null;
  coverUrl: string | null;
  speaker: string | null;
  startTime: Date;
  endTime: Date | null;
  location: string;
  registrationDeadline: Date;
  capacity: number | null;
  trainingPoints: number;
  status: string;
  sourceUrl: string;
  registrationUrl: string | null;
  partnerName: string | null;
  sourceChannel: string;
  sourceCheckedAt: Date | null;
};

export type ImportDecision =
  | { action: "create" }
  | { action: "update"; eventId: number }
  | { action: "unchanged"; eventId: number }
  | { action: "skip"; reason: string };

/** True when every column the importer owns already matches the record. */
export function sameListedRow(existing: ExistingListedRow, row: ListedEventRow): boolean {
  const sameDate = (left: Date | null, right: Date | null) =>
    left === null || right === null ? left === right : left.getTime() === right.getTime();

  return (
    existing.name === row.name &&
    existing.description === row.description &&
    existing.coverUrl === row.coverUrl &&
    existing.speaker === row.speaker &&
    sameDate(existing.startTime, row.startTime) &&
    sameDate(existing.endTime, row.endTime) &&
    existing.location === row.location &&
    sameDate(existing.registrationDeadline, row.registrationDeadline) &&
    existing.capacity === row.capacity &&
    existing.trainingPoints === row.trainingPoints &&
    existing.status === row.status &&
    existing.sourceUrl === row.sourceUrl &&
    existing.registrationUrl === row.registrationUrl &&
    existing.partnerName === row.partnerName &&
    existing.sourceChannel === row.sourceChannel &&
    sameDate(existing.sourceCheckedAt, row.sourceCheckedAt)
  );
}

/**
 * Idempotent decision for one record. A MANAGED row is never overwritten, and
 * an identical LISTED row is left alone so running the import twice writes
 * nothing the second time.
 */
export function decideImportAction(existing: ExistingListedRow | null, row: ListedEventRow): ImportDecision {
  if (!existing) {
    return { action: "create" };
  }

  if (existing.listingType !== "LISTED") {
    return {
      action: "skip",
      reason: `event ${existing.id} is MANAGED; a LISTED import never overwrites it`,
    };
  }

  return sameListedRow(existing, row)
    ? { action: "unchanged", eventId: existing.id }
    : { action: "update", eventId: existing.id };
}

import type { RegistrationStatus } from "../../generated/prisma/client.ts";
import { prisma } from "../config/prisma.ts";
import { ApiError } from "../middlewares/error-handler.ts";
import * as eventModel from "../models/event.model.ts";
import { assertCanManageEvent, type EventActor } from "./event.service.ts";

export type EventReport = {
  eventId: number;
  eventName: string;
  capacity: number | null;
  registered: number;
  waitlisted: number;
  cancelled: number;
  checkedIn: number;
  attendanceRate: number;
  pointsAwarded: number;
};

const STATUS_LABELS: Record<RegistrationStatus, string> = {
  REGISTERED: "Đã đăng ký",
  WAITLISTED: "Danh sách chờ",
  CANCELLED: "Đã huỷ",
};

const CSV_HEADER =
  "Họ tên,MSSV,Email,Trạng thái,Đăng ký lúc,Điểm danh lúc";

const timestampFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Ho_Chi_Minh",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** `dd/mm/yyyy HH:mm` in Vietnam time, as the contract fixes it. */
function csvTimestamp(date: Date | null): string {
  if (!date) {
    return "";
  }
  const parts = timestampFormatter.formatToParts(date);
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${value("day")}/${value("month")}/${value("year")} ${value("hour")}:${value("minute")}`;
}

function csvField(value: string): string {
  return /[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/** Loads the event and enforces the same manager rule as every event action. */
async function loadManagedEvent(id: number, actor: EventActor) {
  const event = await eventModel.findEventById(id);
  if (!event) {
    throw new ApiError(404, "NOT_FOUND", "Event not found");
  }
  await assertCanManageEvent(event, actor);
  return event;
}

export async function getEventReport(
  id: number,
  actor: EventActor,
): Promise<EventReport> {
  const event = await loadManagedEvent(id, actor);

  const [statusRows, checkedIn, pointSum] = await Promise.all([
    prisma.registration.groupBy({
      by: ["status"],
      where: { eventId: id },
      _count: { _all: true },
    }),
    prisma.registration.count({ where: { eventId: id, checkedInAt: { not: null } } }),
    prisma.trainingPointLog.aggregate({
      where: { eventId: id },
      _sum: { points: true },
    }),
  ]);

  const countFor = (status: RegistrationStatus) =>
    statusRows.find((row) => row.status === status)?._count._all ?? 0;
  const registered = countFor("REGISTERED");

  return {
    eventId: event.id,
    eventName: event.name,
    capacity: event.capacity,
    registered,
    waitlisted: countFor("WAITLISTED"),
    cancelled: countFor("CANCELLED"),
    checkedIn,
    attendanceRate: registered === 0 ? 0 : Math.round((checkedIn / registered) * 100),
    pointsAwarded: pointSum._sum.points ?? 0,
  };
}

/**
 * The CSV body for one event, BOM included so Excel keeps the diacritics.
 * Permission is checked before any registration is read.
 */
export async function buildRegistrationsCsv(
  id: number,
  actor: EventActor,
): Promise<string> {
  await loadManagedEvent(id, actor);

  const rows = await prisma.registration.findMany({
    where: { eventId: id },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: {
      status: true,
      createdAt: true,
      checkedInAt: true,
      user: {
        select: {
          name: true,
          email: true,
          studentProfile: { select: { studentId: true } },
        },
      },
    },
  });

  const lines = rows.map((row) =>
    [
      csvField(row.user.name),
      csvField(row.user.studentProfile?.studentId ?? ""),
      csvField(row.user.email),
      STATUS_LABELS[row.status],
      csvTimestamp(row.createdAt),
      csvTimestamp(row.checkedInAt),
    ].join(","),
  );

  return `\uFEFF${[CSV_HEADER, ...lines].join("\r\n")}\r\n`;
}

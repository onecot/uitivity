import request from "supertest";
import { createApp } from "../src/app.ts";
import {
  createManagedEvent,
  createTestStudent,
  removeCheckinTestData,
} from "./helpers/checkin.ts";

const app = createApp();
const api = (path: string) => `/api/v1${path}`;

function register(eventId: number, token: string) {
  return request(app)
    .post(api(`/events/${eventId}/registrations`))
    .set("Authorization", `Bearer ${token}`);
}

function cancel(registrationId: number, token: string) {
  return request(app)
    .delete(api(`/registrations/${registrationId}`))
    .set("Authorization", `Bearer ${token}`);
}

function checkIn(qrToken: string, token: string) {
  return request(app)
    .post(api("/check-in"))
    .set("Authorization", `Bearer ${token}`)
    .send({ qrToken });
}

function getReport(eventId: number, token: string) {
  return request(app)
    .get(api(`/events/${eventId}/report`))
    .set("Authorization", `Bearer ${token}`);
}

function getCsv(eventId: number, token: string) {
  return request(app)
    .get(api(`/events/${eventId}/registrations.csv`))
    .set("Authorization", `Bearer ${token}`);
}

afterEach(async () => {
  await removeCheckinTestData();
});

/** One checked-in attendee, one still waiting, one who cancelled. */
async function reportFixture() {
  const { event, officer } = await createManagedEvent({ capacity: 1, trainingPoints: 5 });
  const checkedInStudent = await createTestStudent();
  const waitlistedStudent = await createTestStudent();
  const cancelledStudent = await createTestStudent();

  const ticket = await register(event.id, checkedInStudent.token);
  expect(ticket.status).toBe(201);
  await register(event.id, waitlistedStudent.token);
  const cancelled = await register(event.id, cancelledStudent.token);
  await cancel(cancelled.body.data.id, cancelledStudent.token);
  await checkIn(ticket.body.data.qrToken, officer.token);

  return { event, officer, checkedInStudent, waitlistedStudent, cancelledStudent };
}

describe("GET /api/v1/events/:id/report", () => {
  it("summarises registrations, check-ins and points for the organizer", async () => {
    const { event, officer } = await reportFixture();

    const response = await getReport(event.id, officer.token);

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({
      eventId: event.id,
      eventName: event.name,
      capacity: 1,
      registered: 1,
      waitlisted: 1,
      cancelled: 1,
      checkedIn: 1,
      attendanceRate: 100,
      pointsAwarded: 5,
    });
  });

  it("refuses a student who does not manage the event", async () => {
    const { event, checkedInStudent } = await reportFixture();

    const response = await getReport(event.id, checkedInStudent.token);

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe("FORBIDDEN");
  });

  it("answers 404 for an unknown event", async () => {
    const { officer } = await reportFixture();

    const response = await getReport(999_999_999, officer.token);

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });
});

describe("GET /api/v1/events/:id/registrations.csv", () => {
  it("returns a BOM CSV with the fixed header and one row per registration", async () => {
    const { event, officer, checkedInStudent } = await reportFixture();

    const response = await getCsv(event.id, officer.token);

    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toContain("text/csv");
    expect(response.headers["content-disposition"]).toBe(
      `attachment; filename="event-${event.id}-registrations.csv"`,
    );

    const lines = response.text.split("\r\n");
    expect(lines[0]).toBe("\uFEFFHọ tên,MSSV,Email,Trạng thái,Đăng ký lúc,Điểm danh lúc");
    const rows = lines.slice(1).filter((line) => line !== "");
    expect(rows).toHaveLength(3);
    // Ordered by created_at: the checked-in student registered first.
    expect(rows[0]).toContain(checkedInStudent.studentId);
    expect(rows[0]).toContain("Đã đăng ký");
    expect(rows[1]).toContain("Danh sách chờ");
    expect(rows[2]).toContain("Đã huỷ");
    // Check-in timestamp is `dd/mm/yyyy HH:mm`.
    expect(rows[0]).toMatch(/,\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/);
  });

  it("refuses a student who does not manage the event", async () => {
    const { event, checkedInStudent } = await reportFixture();

    const response = await getCsv(event.id, checkedInStudent.token);

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe("FORBIDDEN");
  });
});

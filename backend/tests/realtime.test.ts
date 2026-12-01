import http from "node:http";
import request from "supertest";
import { createApp } from "../src/app.ts";
import { prisma } from "../src/config/prisma.ts";
import { signTestToken } from "./helpers/auth.ts";
import {
  addDepartmentStaff,
  createDepartmentOrganizer,
  createTestDepartment,
  createTestUser,
  makeEventPayload,
  removeEventTestData,
} from "./helpers/events.ts";

const app = createApp();
const api = (path: string) => `/api/v1${path}`;

afterEach(async () => {
  await removeEventTestData();
});

function openStream(
  baseUrl: string,
  token: string,
): Promise<{ chunks: string[]; close: () => void }> {
  return new Promise((resolve, reject) => {
    const chunks: string[] = [];
    const req = http.get(
      `${baseUrl}${api("/realtime/stream")}`,
      { headers: { Authorization: `Bearer ${token}` } },
      (res) => {
        res.setEncoding("utf8");
        res.on("data", (chunk: string) => {
          chunks.push(chunk);
          if (chunks.join("").includes(": connected")) {
            resolve({
              chunks,
              close: () => {
                req.destroy();
                res.destroy();
              },
            });
          }
        });
      },
    );
    req.on("error", reject);
  });
}

describe("GET /api/v1/realtime/stream", () => {
  it("requires authentication", async () => {
    const response = await request(app).get(api("/realtime/stream"));
    expect(response.status).toBe(401);
  });

  it("pushes check-in events to the attendee and organizer manager only", async () => {
    const department = await createTestDepartment();
    const organizer = await createDepartmentOrganizer(department.id);
    const staff = await createTestUser("STAFF");
    await addDepartmentStaff(staff.id, department.id);
    const staffToken = signTestToken("STAFF", staff.id);

    const attendee = await createTestUser("STUDENT");
    await prisma.studentProfile.create({
      data: {
        userId: attendee.id,
        studentId: String(25520000 + (attendee.id % 9999)).padStart(8, "0"),
        className: "KHMT2025.1",
      },
    });
    const attendeeToken = signTestToken("STUDENT", attendee.id);

    const outsider = await createTestUser("STUDENT");
    const outsiderToken = signTestToken("STUDENT", outsider.id);

    const payload = makeEventPayload({ type: "DEPARTMENT", id: department.id });
    const event = await prisma.event.create({
      data: {
        organizerId: organizer.id,
        name: payload.name,
        description: payload.description ?? null,
        location: payload.location,
        startTime: new Date(payload.startTime),
        endTime: payload.endTime ? new Date(payload.endTime) : null,
        registrationDeadline: new Date(payload.registrationDeadline),
        trainingPoints: payload.trainingPoints,
        capacity: payload.capacity ?? null,
        status: "PUBLISHED",
      },
    });
    const reg = await prisma.registration.create({
      data: {
        userId: attendee.id,
        eventId: event.id,
        status: "REGISTERED",
        qrToken: `rt-${Date.now()}-${attendee.id}`,
      },
    });

    const server = app.listen(0);
    const address = server.address();
    if (!address || typeof address === "string") {
      throw new Error("Expected ephemeral port");
    }
    const baseUrl = `http://127.0.0.1:${address.port}`;

    const [attendeeStream, staffStream, outsiderStream] = await Promise.all([
      openStream(baseUrl, attendeeToken),
      openStream(baseUrl, staffToken),
      openStream(baseUrl, outsiderToken),
    ]);

    try {
      const checkInRes = await request(app)
        .post(api("/check-in"))
        .set("Authorization", `Bearer ${staffToken}`)
        .send({ qrToken: reg.qrToken });
      expect(checkInRes.status).toBe(200);

      await new Promise((resolve) => setTimeout(resolve, 150));

      const attendeeText = attendeeStream.chunks.join("");
      const staffText = staffStream.chunks.join("");
      const outsiderText = outsiderStream.chunks.join("");

      expect(attendeeText).toContain("event: check-in");
      expect(attendeeText).toContain(`"registrationId":${reg.id}`);
      expect(staffText).toContain("event: check-in");
      expect(staffText).toContain(`"eventId":${event.id}`);
      expect(outsiderText).not.toContain("event: check-in");
    } finally {
      attendeeStream.close();
      staffStream.close();
      outsiderStream.close();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});

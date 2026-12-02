import request from "supertest";
import { createApp } from "../src/app.ts";
import { prisma } from "../src/config/prisma.ts";
import { signTestToken } from "./helpers/auth.ts";
import { createTestStudent, removeCheckinTestData } from "./helpers/checkin.ts";

const app = createApp();
const api = (path: string) => `/api/v1${path}`;

const createdClubIds: number[] = [];
const createdDeptIds: number[] = [];
const createdUserIds: number[] = [];

afterEach(async () => {
  await removeCheckinTestData();
  if (createdClubIds.length > 0) {
    await prisma.event.deleteMany({ where: { organizer: { clubId: { in: createdClubIds } } } });
    await prisma.organizer.deleteMany({ where: { clubId: { in: createdClubIds } } });
    await prisma.club.deleteMany({ where: { id: { in: createdClubIds } } });
    createdClubIds.length = 0;
  }
  if (createdDeptIds.length > 0) {
    await prisma.organizer.deleteMany({ where: { departmentId: { in: createdDeptIds } } });
    await prisma.departmentStaff.deleteMany({ where: { departmentId: { in: createdDeptIds } } });
    await prisma.department.deleteMany({ where: { id: { in: createdDeptIds } } });
    createdDeptIds.length = 0;
  }
  if (createdUserIds.length > 0) {
    await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    createdUserIds.length = 0;
  }
});

async function setupClubAndUsers() {
  const officer = await createTestStudent();
  const member = await createTestStudent();
  const outsider = await createTestStudent();
  createdUserIds.push(officer.id, member.id, outsider.id);

  const club = await prisma.club.create({
    data: { name: `Internal Test Club ${Date.now()}`, status: "APPROVED" },
  });
  createdClubIds.push(club.id);
  await prisma.organizer.create({ data: { type: "CLUB", clubId: club.id } });
  await prisma.clubMember.createMany({
    data: [
      { clubId: club.id, userId: officer.id, status: "ACTIVE", position: "OWNER", joinedAt: new Date() },
      { clubId: club.id, userId: member.id, status: "ACTIVE", position: "MEMBER", joinedAt: new Date() },
    ],
  });
  return { club, officer, member, outsider };
}

function futureSchedule() {
  const start = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
  const deadline = new Date(start.getTime() - 24 * 60 * 60 * 1000);
  return {
    startTime: start.toISOString(),
    endTime: end.toISOString(),
    registrationDeadline: deadline.toISOString(),
  };
}

describe("Club-only internal events (CLUB_MEMBERS)", () => {
  it("hides CLUB_MEMBERS events from guests/outsiders and allows active club members to view, register, and receive notifications", async () => {
    const { club, officer, member, outsider } = await setupClubAndUsers();
    const schedule = futureSchedule();

    const createRes = await request(app)
      .post(api("/events"))
      .set("Authorization", `Bearer ${officer.token}`)
      .send({
        organizer: { type: "CLUB", id: club.id },
        name: "Sinh hoạt nội bộ tháng 12",
        location: "Phòng B1.02",
        trainingPoints: 0,
        visibility: "CLUB_MEMBERS",
        ...schedule,
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.visibility).toBe("CLUB_MEMBERS");
    const eventId = createRes.body.data.id as number;

    const pubRes = await request(app)
      .post(api(`/events/${eventId}/publish`))
      .set("Authorization", `Bearer ${officer.token}`);
    expect(pubRes.status).toBe(200);

    // Outsider follows the club, yet must still NOT see the internal event or notification
    await prisma.followedUnit.create({ data: { userId: outsider.id, clubId: club.id } });

    const guestList = await request(app).get(api("/events"));
    expect(guestList.status).toBe(200);
    expect(guestList.body.data.some((e: { id: number }) => e.id === eventId)).toBe(false);

    const outsiderList = await request(app)
      .get(api("/events"))
      .set("Authorization", `Bearer ${outsider.token}`);
    expect(outsiderList.status).toBe(200);
    expect(outsiderList.body.data.some((e: { id: number }) => e.id === eventId)).toBe(false);

    const outsiderDetail = await request(app)
      .get(api(`/events/${eventId}`))
      .set("Authorization", `Bearer ${outsider.token}`);
    expect(outsiderDetail.status).toBe(404);

    const outsiderReg = await request(app)
      .post(api(`/events/${eventId}/registrations`))
      .set("Authorization", `Bearer ${outsider.token}`);
    expect(outsiderReg.status).toBe(404);

    const outsiderNotif = await request(app)
      .get(api("/me/notifications"))
      .set("Authorization", `Bearer ${outsider.token}`);
    expect(outsiderNotif.status).toBe(200);
    expect(outsiderNotif.body.data.newEvents.some((e: { id: number }) => e.id === eventId)).toBe(false);

    // Active member sees event, registers, and receives new-event notification
    const memberList = await request(app)
      .get(api("/events"))
      .set("Authorization", `Bearer ${member.token}`);
    expect(memberList.status).toBe(200);
    expect(memberList.body.data.some((e: { id: number }) => e.id === eventId)).toBe(true);

    const memberDetail = await request(app)
      .get(api(`/events/${eventId}`))
      .set("Authorization", `Bearer ${member.token}`);
    expect(memberDetail.status).toBe(200);
    expect(memberDetail.body.data.visibility).toBe("CLUB_MEMBERS");

    const memberReg = await request(app)
      .post(api(`/events/${eventId}/registrations`))
      .set("Authorization", `Bearer ${member.token}`);
    expect(memberReg.status).toBe(201);
    expect(memberReg.body.data.qrToken).toBeTruthy();

    const memberNotif = await request(app)
      .get(api("/me/notifications"))
      .set("Authorization", `Bearer ${member.token}`);
    expect(memberNotif.status).toBe(200);
    expect(memberNotif.body.data.newEvents.some((e: { id: number }) => e.id === eventId)).toBe(true);
  });

  it("rejects CLUB_MEMBERS on department events and blocks narrowing PUBLIC -> CLUB_MEMBERS when non-members are registered", async () => {
    const { club, officer, outsider } = await setupClubAndUsers();
    const schedule = futureSchedule();

    const staffUser = await prisma.user.create({
      data: {
        name: "Dept Staff",
        email: `staff.${Date.now()}@uit.edu.vn`,
        passwordHash: "hash",
        role: "STAFF",
      },
    });
    createdUserIds.push(staffUser.id);
    const dept = await prisma.department.create({ data: { name: `Dept ${Date.now()}` } });
    createdDeptIds.push(dept.id);
    await prisma.organizer.create({ data: { type: "DEPARTMENT", departmentId: dept.id } });
    await prisma.departmentStaff.create({ data: { userId: staffUser.id, departmentId: dept.id } });
    const staffToken = signTestToken("STAFF", staffUser.id);

    const deptRes = await request(app)
      .post(api("/events"))
      .set("Authorization", `Bearer ${staffToken}`)
      .send({
        organizer: { type: "DEPARTMENT", id: dept.id },
        name: "Dept event",
        location: "Hội trường E",
        trainingPoints: 0,
        visibility: "CLUB_MEMBERS",
        ...schedule,
      });
    expect(deptRes.status).toBe(400);

    // Published PUBLIC event with outsider registration cannot narrow to CLUB_MEMBERS
    const pubCreate = await request(app)
      .post(api("/events"))
      .set("Authorization", `Bearer ${officer.token}`)
      .send({
        organizer: { type: "CLUB", id: club.id },
        name: "Public Club Event",
        location: "Sân trường",
        trainingPoints: 2,
        visibility: "PUBLIC",
        ...schedule,
      });
    expect(pubCreate.status).toBe(201);
    const eventId = pubCreate.body.data.id as number;

    await request(app)
      .post(api(`/events/${eventId}/publish`))
      .set("Authorization", `Bearer ${officer.token}`);
    await request(app)
      .post(api(`/events/${eventId}/registrations`))
      .set("Authorization", `Bearer ${outsider.token}`);

    const narrowRes = await request(app)
      .patch(api(`/events/${eventId}`))
      .set("Authorization", `Bearer ${officer.token}`)
      .send({ visibility: "CLUB_MEMBERS" });
    expect(narrowRes.status).toBe(409);

    // Widening CLUB_MEMBERS -> PUBLIC succeeds
    const internalCreate = await request(app)
      .post(api("/events"))
      .set("Authorization", `Bearer ${officer.token}`)
      .send({
        organizer: { type: "CLUB", id: club.id },
        name: "Internal then Public",
        location: "B1.02",
        trainingPoints: 0,
        visibility: "CLUB_MEMBERS",
        ...schedule,
      });
    const internalId = internalCreate.body.data.id as number;
    await request(app)
      .post(api(`/events/${internalId}/publish`))
      .set("Authorization", `Bearer ${officer.token}`);

    const widenRes = await request(app)
      .patch(api(`/events/${internalId}`))
      .set("Authorization", `Bearer ${officer.token}`)
      .send({ visibility: "PUBLIC" });
    expect(widenRes.status).toBe(200);
    expect(widenRes.body.data.visibility).toBe("PUBLIC");
  });
});

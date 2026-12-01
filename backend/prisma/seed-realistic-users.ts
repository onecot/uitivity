/**
 * Replaces user accounts and user-generated activity (profiles, memberships,
 * department staff, registrations, training point logs, follows) with a
 * realistic UIT dataset while preserving existing events, clubs, departments,
 * tags, and Blob media URLs.
 *
 * Also ensures every department (17) and every club (20) has an `Organizer`
 * row so every unit can manage events.
 *
 * Safety:
 *   - dry-run by default; pass `--apply` to write;
 *   - refuses remote hosts unless `--allow-remote` is also passed.
 *
 * Run:
 *   npm --prefix backend run db:seed-users            (dry run)
 *   npm --prefix backend run db:seed-users -- --apply (write local)
 */
import crypto from "node:crypto";
import bcrypt from "bcrypt";
import { prisma } from "../src/config/prisma.ts";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);
const TRANSACTION_TIMEOUT_MS = 60_000;
const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD || "UitDemo@2026";
const SEMESTER = "2026-1";

const args = new Set(process.argv.slice(2));
const apply = args.has("--apply");
const allowRemote = args.has("--allow-remote");

function fail(message: string): never {
  console.error(`[seed-realistic-users] ${message}`);
  process.exit(1);
}

function checkTarget(rawUrl: string | undefined): string {
  if (!rawUrl) {
    fail("DATABASE_URL is required");
  }
  const url = new URL(rawUrl);
  if (!LOCAL_HOSTS.has(url.hostname) && !allowRemote) {
    fail(`Refusing non-local host "${url.hostname}" without --allow-remote`);
  }
  return `${url.hostname}:${url.port || "3306"}/${url.pathname.replace(/^\//, "")}`;
}

/**
 * 16 realistic staff names mapped to each internal UIT department
 * (departments 1..14, 41, 42). Username follows <given><initials>@uit.edu.vn.
 */
const STAFF_SPECS: Array<{ departmentId: number; name: string; email: string }> = [
  { departmentId: 1, name: "Nguyễn Minh Tuấn", email: "tuannm@uit.edu.vn" },
  { departmentId: 2, name: "Trần Thị Thu Hà", email: "hattt@uit.edu.vn" },
  { departmentId: 3, name: "Lê Hoàng Nam", email: "namlh@uit.edu.vn" },
  { departmentId: 4, name: "Phạm Quốc Bảo", email: "baopq@uit.edu.vn" },
  { departmentId: 5, name: "Võ Thị Ngọc Lan", email: "lanvtn@uit.edu.vn" },
  { departmentId: 6, name: "Đặng Đức Huy", email: "huydd@uit.edu.vn" },
  { departmentId: 7, name: "Huỳnh Thanh Sơn", email: "sonht@uit.edu.vn" },
  { departmentId: 8, name: "Bùi Thị Mai Phương", email: "phuongbtm@uit.edu.vn" },
  { departmentId: 9, name: "Đỗ Văn Hùng", email: "hungdv@uit.edu.vn" },
  { departmentId: 10, name: "Ngô Thị Khánh Linh", email: "linhntk@uit.edu.vn" },
  { departmentId: 11, name: "Dương Quang Vinh", email: "vinhdq@uit.edu.vn" },
  { departmentId: 12, name: "Lý Thị Hồng Nhung", email: "nhunglth@uit.edu.vn" },
  { departmentId: 13, name: "Trịnh Xuân Trường", email: "truongtx@uit.edu.vn" },
  { departmentId: 14, name: "Phan Thị Kim Chi", email: "chiptk@uit.edu.vn" },
  { departmentId: 41, name: "Vũ Thành Đạt", email: "datvt@uit.edu.vn" },
  { departmentId: 42, name: "Hồ Thị Bích Ngọc", email: "ngochtb@uit.edu.vn" },
];

const LAST_NAMES = [
  "Nguyễn",
  "Trần",
  "Lê",
  "Phạm",
  "Hoàng",
  "Huỳnh",
  "Phan",
  "Vũ",
  "Võ",
  "Đặng",
  "Bùi",
  "Đỗ",
  "Hồ",
  "Ngô",
  "Dương",
  "Lý",
];
const MIDDLE_NAMES = ["Văn", "Thị", "Minh", "Ngọc", "Hoàng", "Thanh", "Quốc", "Anh", "Gia", "Đức"];
const GIVEN_NAMES = [
  "An",
  "Bình",
  "Châu",
  "Dũng",
  "Duy",
  "Giang",
  "Hà",
  "Hải",
  "Hiếu",
  "Hòa",
  "Hưng",
  "Khang",
  "Khánh",
  "Khoa",
  "Lam",
  "Linh",
  "Long",
  "Minh",
  "My",
  "Nam",
  "Ngân",
  "Nghĩa",
  "Nhân",
  "Nhi",
  "Phong",
  "Phúc",
  "Phương",
  "Quân",
  "Quỳnh",
  "Tài",
  "Tâm",
  "Thảo",
  "Thịnh",
  "Thư",
  "Tiến",
  "Trang",
  "Trung",
  "Tú",
  "Uyên",
  "Vy",
];

const COHORTS = ["23", "24", "25", "26"] as const;
const STUDENTS_PER_COHORT = 20;
const FACULTY_IDS = [1, 2, 3, 4, 5, 6] as const;

type StudentSpec = {
  name: string;
  email: string;
  studentId: string;
  className: string;
  departmentId: number;
};

function buildStudentSpecs(): StudentSpec[] {
  const result: StudentSpec[] = [];
  let index = 0;

  for (const cohort of COHORTS) {
    for (let seq = 1; seq <= STUDENTS_PER_COHORT; seq += 1) {
      const studentId = `${cohort}52${String(seq).padStart(4, "0")}`;
      const classSection = ((seq - 1) % 4) + 1;
      const className = `KHMT20${cohort}.${classSection}`;
      const last = LAST_NAMES[index % LAST_NAMES.length];
      const middle = MIDDLE_NAMES[(index * 3 + 1) % MIDDLE_NAMES.length];
      const given = GIVEN_NAMES[(index * 7 + 2) % GIVEN_NAMES.length];
      const departmentId = FACULTY_IDS[index % FACULTY_IDS.length];

      result.push({
        name: `${last} ${middle} ${given}`,
        email: `${studentId}@gm.uit.edu.vn`,
        studentId,
        className,
        departmentId,
      });
      index += 1;
    }
  }

  return result;
}

function makeQrToken(): string {
  return crypto.randomBytes(24).toString("hex");
}

async function main() {
  const target = checkTarget(process.env.DATABASE_URL);
  const students = buildStudentSpecs();

  const [departments, clubs, events, tags] = await Promise.all([
    prisma.department.findMany({ orderBy: { id: "asc" }, select: { id: true, name: true } }),
    prisma.club.findMany({ orderBy: { id: "asc" }, select: { id: true, name: true } }),
    prisma.event.findMany({
      orderBy: { startTime: "asc" },
      include: { organizer: true },
    }),
    prisma.tag.findMany({ orderBy: { id: "asc" }, select: { id: true, slug: true } }),
  ]);

  console.log(`[seed-realistic-users] target: ${target}`);
  console.log(
    `[seed-realistic-users] preserving ${events.length} events, ${clubs.length} clubs, ${departments.length} departments, ${tags.length} tags`,
  );
  console.log(
    `[seed-realistic-users] plan: 1 ADMIN + ${STAFF_SPECS.length} STAFF + ${students.length} STUDENT (${COHORTS.join("/")} x ${STUDENTS_PER_COHORT}), password="${DEMO_PASSWORD}"`,
  );

  if (!apply) {
    console.log("[seed-realistic-users] dry run complete. Re-run with --apply to write.");
    return;
  }

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const now = new Date();

  const summary = await prisma.$transaction(
    async (tx) => {
      // 1. Clear user-dependent tables while keeping events, clubs, departments, tags.
      await tx.trainingPointLog.deleteMany();
      await tx.eventAnnouncement.deleteMany();
      await tx.eventManager.deleteMany();
      await tx.registration.deleteMany();
      await tx.clubMember.deleteMany();
      await tx.departmentStaff.deleteMany();
      await tx.studentProfile.deleteMany();
      await tx.userTag.deleteMany();
      await tx.followedUnit.deleteMany();
      await tx.user.deleteMany();

      // 2. Ensure every department and every club has an Organizer row.
      for (const dept of departments) {
        const existing = await tx.organizer.findFirst({
          where: { type: "DEPARTMENT", departmentId: dept.id },
        });
        if (!existing) {
          await tx.organizer.create({ data: { type: "DEPARTMENT", departmentId: dept.id } });
        }
      }
      for (const club of clubs) {
        const existing = await tx.organizer.findFirst({
          where: { type: "CLUB", clubId: club.id },
        });
        if (!existing) {
          await tx.organizer.create({ data: { type: "CLUB", clubId: club.id } });
        }
      }

      // 3. Create 1 ADMIN.
      const admin = await tx.user.create({
        data: {
          name: "Quản trị viên UITivity",
          email: "admin@uit.edu.vn",
          passwordHash,
          role: "ADMIN",
        },
      });

      // 4. Create 16 STAFF and link each to their department (+ CTSV staff also covers #40).
      const staffByDeptId = new Map<number, number>();
      const validDeptIds = new Set(departments.map((d) => d.id));
      const deptStaffRows: Array<{ userId: number; departmentId: number }> = [];
      for (const spec of STAFF_SPECS) {
        if (!validDeptIds.has(spec.departmentId)) {
          continue;
        }
        const staff = await tx.user.create({
          data: {
            name: spec.name,
            email: spec.email,
            passwordHash,
            role: "STAFF",
          },
        });
        deptStaffRows.push({ userId: staff.id, departmentId: spec.departmentId });
        staffByDeptId.set(spec.departmentId, staff.id);
      }
      // External partner unit (#40) is co-managed by CTSV staff (#8) if present.
      const ctsvStaffId = staffByDeptId.get(8) ?? admin.id;
      if (validDeptIds.has(40) && !staffByDeptId.has(40)) {
        deptStaffRows.push({ userId: ctsvStaffId, departmentId: 40 });
        staffByDeptId.set(40, ctsvStaffId);
      }
      if (deptStaffRows.length > 0) {
        await tx.departmentStaff.createMany({ data: deptStaffRows });
      }

      // 5. Create 80 STUDENT accounts + StudentProfiles in bulk.
      await tx.user.createMany({
        data: students.map((spec) => ({
          name: spec.name,
          email: spec.email,
          passwordHash,
          role: "STUDENT" as const,
        })),
      });
      const createdUserRows = await tx.user.findMany({
        where: { role: "STUDENT" },
        select: { id: true, email: true },
      });
      const userIdByEmail = new Map(createdUserRows.map((u) => [u.email, u.id]));
      const createdStudents = students.map((spec) => {
        const id = userIdByEmail.get(spec.email);
        if (!id) throw new Error(`Missing created user for ${spec.email}`);
        return { id, studentId: spec.studentId, email: spec.email };
      });
      await tx.studentProfile.createMany({
        data: students.map((spec) => ({
          userId: userIdByEmail.get(spec.email)!,
          studentId: spec.studentId,
          className: spec.className,
          departmentId: spec.departmentId,
        })),
      });

      // 6. Populate club_members across all 20 clubs (OWNER, OFFICER, MEMBER, PENDING).
      // Keep primary demo student (25520001) as OFFICER of club 1 & MEMBER of club 2 only.
      const demoStudent =
        createdStudents.find((s) => s.studentId === "25520001") ?? createdStudents[0];
      const pool = createdStudents.filter((s) => s.id !== demoStudent.id);
      const clubMemberRows: Array<{
        clubId: number;
        userId: number;
        status: "ACTIVE" | "PENDING";
        position: "OWNER" | "OFFICER" | "MEMBER";
        joinedAt: Date | null;
      }> = [];

      for (let cIdx = 0; cIdx < clubs.length; cIdx += 1) {
        const club = clubs[cIdx];
        const addedUserIds = new Set<number>();

        const queueMember = (
          userId: number,
          status: "ACTIVE" | "PENDING",
          position: "OWNER" | "OFFICER" | "MEMBER",
        ) => {
          if (addedUserIds.has(userId)) return;
          addedUserIds.add(userId);
          clubMemberRows.push({
            clubId: club.id,
            userId,
            status,
            position,
            joinedAt: status === "ACTIVE" ? new Date(now.getTime() - 30 * 86_400_000) : null,
          });
        };

        // 1 OWNER + 2 OFFICERs + 6 MEMBERs + 2 PENDING per club, rotating through pool.
        const base = cIdx * 4;
        queueMember(pool[base % pool.length].id, "ACTIVE", "OWNER");

        if (cIdx === 0) {
          queueMember(demoStudent.id, "ACTIVE", "OFFICER");
          queueMember(pool[(base + 1) % pool.length].id, "ACTIVE", "OFFICER");
        } else {
          queueMember(pool[(base + 1) % pool.length].id, "ACTIVE", "OFFICER");
          queueMember(pool[(base + 2) % pool.length].id, "ACTIVE", "OFFICER");
        }

        if (cIdx === 1) {
          queueMember(demoStudent.id, "ACTIVE", "MEMBER");
        }
        for (let m = 3; m <= 8; m += 1) {
          queueMember(pool[(base + m) % pool.length].id, "ACTIVE", "MEMBER");
        }
        for (let p = 9; p <= 10; p += 1) {
          queueMember(pool[(base + p) % pool.length].id, "PENDING", "MEMBER");
        }
      }
      if (clubMemberRows.length > 0) {
        await tx.clubMember.createMany({ data: clubMemberRows });
      }

      // 7. Populate registrations & training_point_logs across all 23 events in bulk.
      const registrationRows: Array<{
        userId: number;
        eventId: number;
        status: "REGISTERED" | "WAITLISTED" | "CANCELLED";
        qrToken: string | null;
        checkedInAt?: Date | null;
        checkedInBy?: number | null;
        createdAt: Date;
      }> = [];
      const pointLogRows: Array<{
        studentId: string;
        eventId: number;
        points: number;
        semester: string;
      }> = [];

      for (let eIdx = 0; eIdx < events.length; eIdx += 1) {
        const ev = events[eIdx];
        const isPast = ev.status === "ENDED" || ev.startTime.getTime() < now.getTime();
        const cap = ev.capacity ?? 60;
        const deptId = ev.organizer.departmentId ?? 8;
        const checkerId = staffByDeptId.get(deptId) ?? admin.id;

        let targetRegistered = isPast
          ? Math.min(cap, 18 + (eIdx % 12))
          : Math.min(cap, Math.max(8, Math.floor(cap * 0.35)));
        let targetWaitlist = 0;

        // Make Momo Office Tour (#155, cap 25) full with 5 waitlisted for demo steps 3-5.
        if (ev.id === 155 || (!isPast && cap <= 25)) {
          targetRegistered = cap;
          targetWaitlist = 5;
        }

        const startOffset = (eIdx * 7) % createdStudents.length;
        const picked: typeof createdStudents = [];
        for (let i = 0; i < Math.min(createdStudents.length, targetRegistered + targetWaitlist + 2); i += 1) {
          picked.push(createdStudents[(startOffset + i) % createdStudents.length]);
        }

        const demoIdx = picked.findIndex((s) => s.id === demoStudent.id);
        if (demoIdx !== -1) {
          picked.splice(demoIdx, 1);
        }
        if (isPast && eIdx < 4) {
          picked.unshift(demoStudent);
        } else if (ev.id === 155) {
          picked.splice(Math.min(targetRegistered, picked.length), 0, demoStudent);
        } else if (!isPast && (ev.id === 158 || ev.id === 147)) {
          picked.unshift(demoStudent);
        }

        for (let i = 0; i < picked.length && i < targetRegistered + targetWaitlist + 2; i += 1) {
          const st = picked[i];
          const regCreatedAt = new Date(
            Math.min(now.getTime() - 3_600_000, ev.startTime.getTime() - (72 - (i % 48)) * 3_600_000),
          );

          if (i < targetRegistered) {
            const shouldCheckIn = isPast && (st.id === demoStudent.id || i % 4 !== 3);
            const checkedInAt = shouldCheckIn
              ? new Date(ev.startTime.getTime() + (10 + (i % 25)) * 60_000)
              : null;

            registrationRows.push({
              userId: st.id,
              eventId: ev.id,
              status: "REGISTERED",
              qrToken: makeQrToken(),
              checkedInAt,
              checkedInBy: shouldCheckIn ? checkerId : null,
              createdAt: regCreatedAt,
            });

            if (shouldCheckIn && ev.trainingPoints > 0) {
              pointLogRows.push({
                studentId: st.studentId,
                eventId: ev.id,
                points: ev.trainingPoints,
                semester: SEMESTER,
              });
            }
          } else if (i < targetRegistered + targetWaitlist) {
            registrationRows.push({
              userId: st.id,
              eventId: ev.id,
              status: "WAITLISTED",
              qrToken: null,
              createdAt: regCreatedAt,
            });
          } else {
            registrationRows.push({
              userId: st.id,
              eventId: ev.id,
              status: "CANCELLED",
              qrToken: null,
              createdAt: regCreatedAt,
            });
          }
        }
      }

      if (registrationRows.length > 0) {
        await tx.registration.createMany({ data: registrationRows });
      }
      if (pointLogRows.length > 0) {
        await tx.trainingPointLog.createMany({ data: pointLogRows });
      }

      // 8. Seed initial follows for demoStudent (3 tags, 1 club, 1 department).
      if (tags.length > 0) {
        await tx.userTag.createMany({
          data: tags.slice(0, 3).map((tag) => ({ userId: demoStudent.id, tagId: tag.id })),
        });
      }
      const followedRows: Array<{ userId: number; clubId?: number; departmentId?: number }> = [];
      if (clubs[0]) followedRows.push({ userId: demoStudent.id, clubId: clubs[0].id });
      if (departments[0]) followedRows.push({ userId: demoStudent.id, departmentId: departments[0].id });
      if (followedRows.length > 0) {
        await tx.followedUnit.createMany({ data: followedRows });
      }

      return {
        users: 1 + staffByDeptId.size - (validDeptIds.has(40) ? 1 : 0) + createdStudents.length,
        staff: STAFF_SPECS.filter((s) => validDeptIds.has(s.departmentId)).length,
        students: createdStudents.length,
        clubMembers: clubMemberRows.length,
        registrations: registrationRows.length,
        pointLogs: pointLogRows.length,
      };
    },
    { timeout: TRANSACTION_TIMEOUT_MS },
  );

  console.log("[seed-realistic-users] done:", summary);
  console.log(
    `[seed-realistic-users] demo logins (password: ${DEMO_PASSWORD}): admin@uit.edu.vn | tuannm@uit.edu.vn (STAFF) | ${students[40].email} (STUDENT, officer CLB #1)`,
  );
}

main()
  .catch((error) => {
    console.error("[seed-realistic-users] failed:", error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

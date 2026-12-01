/**
 * Demo seed for UITivity (Slice 4).
 *
 * Source of truth: docs/seed-data.md and docs/plans/slice-4-seed.md.
 *
 * This script destroys and recreates all application data, so it refuses to run
 * unless both guards are present:
 *   - SEED_DEMO_PASSWORD: the password given to every demo account.
 *   - SEED_ALLOW_RESET=yes: explicit acknowledgement that data will be deleted.
 *
 * It prints the target host and database before deleting anything and never
 * prints the password or a password hash.
 *
 * Run: npm run db:seed   (same as `node prisma/seed.ts`)
 */
import { randomBytes } from "node:crypto";
import bcrypt from "bcrypt";
import { BCRYPT_COST } from "../src/config/auth.ts";
import { prisma } from "../src/config/prisma.ts";
import { semesterFor } from "../src/config/semester.ts";

const DEMO_PASSWORD_VAR = "SEED_DEMO_PASSWORD";
const RESET_VAR = "SEED_ALLOW_RESET";
const TRANSACTION_TIMEOUT_MS = 30_000;
const STAFF_USER_ID = 2;

const now = new Date();
const day = (offset: number) => new Date(now.getTime() + offset * 24 * 60 * 60 * 1000);
const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 60 * 60 * 1000);

function stop(message: string): never {
  console.error(`[seed] ${message}`);
  process.exit(1);
}

/**
 * Renders `host:port/database` from DATABASE_URL. The URL object is used only
 * for these parts: the password is never read, logged, or embedded.
 */
function describeTarget(rawUrl: string | undefined): string {
  if (!rawUrl) stop("DATABASE_URL is required");
  const url = new URL(rawUrl);
  const database = url.pathname.replace(/^\//, "") || "(none)";
  return `${url.hostname}:${url.port || "3306"}/${database}`;
}

// ---------------------------------------------------------------------------
// Static demo data
// ---------------------------------------------------------------------------

// Official names from uit.edu.vn (Khoa - Bộ môn menu, checked 2026-11-24).
const departments = [
  { id: 1, name: "Khoa Khoa học Máy tính", logoUrl: "/khoa/khmt.png" },
  { id: 2, name: "Khoa Hệ thống Thông tin", logoUrl: "/khoa/httt.png" },
  { id: 3, name: "Khoa Mạng máy tính và Truyền thông", logoUrl: "/khoa/mmtt.png" },
  { id: 4, name: "Khoa Công nghệ Phần mềm", logoUrl: "/khoa/cnpm.png" },
  { id: 5, name: "Khoa Kỹ thuật Máy tính", logoUrl: "/khoa/ktmt.png" },
  { id: 6, name: "Khoa Khoa học và Kỹ thuật Thông tin", logoUrl: "/khoa/khkttt.jpg" },
  // Administrative offices (Phòng/Ban/Văn phòng) that also run UIT events.
  { id: 7, name: "Phòng Đào tạo Đại học", logoUrl: "https://8oiejjdwf7ikdc4r.public.blob.vercel-storage.com/logos/2026/uit-default-zcu9FyPf25vdUyU5C6OHhEwqKb1lnq.png" },
  { id: 8, name: "Phòng Công tác Sinh viên", logoUrl: "https://8oiejjdwf7ikdc4r.public.blob.vercel-storage.com/logos/2026/uit-default-zcu9FyPf25vdUyU5C6OHhEwqKb1lnq.png" },
  { id: 9, name: "Phòng Kế hoạch Tài chính", logoUrl: "https://8oiejjdwf7ikdc4r.public.blob.vercel-storage.com/logos/2026/uit-default-zcu9FyPf25vdUyU5C6OHhEwqKb1lnq.png" },
  { id: 10, name: "Văn phòng Các chương trình Đặc biệt (OEP)", logoUrl: "https://8oiejjdwf7ikdc4r.public.blob.vercel-storage.com/logos/2026/department-10-0fMZhPMbA0ipFsZI6u2EXsLwbWFKbY.jpg" },
  { id: 11, name: "Phòng Khoa học Công nghệ, Đối ngoại và Sau đại học", logoUrl: "https://8oiejjdwf7ikdc4r.public.blob.vercel-storage.com/logos/2026/uit-default-zcu9FyPf25vdUyU5C6OHhEwqKb1lnq.png" },
  { id: 12, name: "Phòng Truyền thông và Tư vấn tuyển sinh", logoUrl: "https://8oiejjdwf7ikdc4r.public.blob.vercel-storage.com/logos/2026/department-12-PAk0H08CaiPakHojGRY4QZ9TD0fiLR.jpg" },
  { id: 13, name: "Văn phòng Đảng - Đoàn thể", logoUrl: "https://8oiejjdwf7ikdc4r.public.blob.vercel-storage.com/logos/2026/uit-default-zcu9FyPf25vdUyU5C6OHhEwqKb1lnq.png" },
  { id: 14, name: "Phòng Tổ chức - Hành chính", logoUrl: "https://8oiejjdwf7ikdc4r.public.blob.vercel-storage.com/logos/2026/uit-default-zcu9FyPf25vdUyU5C6OHhEwqKb1lnq.png" },
];

const demoUsers = [
  { id: 1, name: "Nguyễn Văn An", email: "student@uit.edu.vn", role: "STUDENT" as const },
  { id: 2, name: "Trần Thị Bình", email: "staff@uit.edu.vn", role: "STAFF" as const },
  { id: 3, name: "Lê Văn Cường", email: "admin@uit.edu.vn", role: "ADMIN" as const },
];

/** Fifty distinct Vietnamese names for the fixture accounts. */
const fixtureNames = [
  "Nguyễn Minh Anh",
  "Trần Quốc Bảo",
  "Lê Thị Bích",
  "Phạm Hoàng Dũng",
  "Hoàng Thu Hà",
  "Vũ Đức Hải",
  "Đặng Khánh Hòa",
  "Bùi Minh Khang",
  "Ngô Thị Lan",
  "Đỗ Văn Long",
  "Trịnh Mai Linh",
  "Nguyễn Hữu Nam",
  "Lê Ngọc Nga",
  "Phạm Thanh Nhàn",
  "Trần Bảo Ngọc",
  "Vũ Hoàng Oanh",
  "Đặng Hồng Phúc",
  "Bùi Minh Quân",
  "Ngô Thanh Sơn",
  "Đỗ Thị Tâm",
  "Trịnh Văn Thắng",
  "Nguyễn Thị Thảo",
  "Lê Anh Tuấn",
  "Phạm Quốc Việt",
  "Trần Thu Trang",
  "Vũ Đình Trung",
  "Đặng Thị Tuyết",
  "Bùi Hữu Vinh",
  "Ngô Minh Châu",
  "Đỗ Quang Huy",
  "Trịnh Thị Kim Ngân",
  "Nguyễn Đức Thịnh",
  "Lê Thị Hồng Nhung",
  "Phạm Văn Phúc",
  "Trần Minh Tiến",
  "Vũ Thị Hạnh",
  "Đặng Quốc Toàn",
  "Bùi Thị Yến",
  "Ngô Văn Lâm",
  "Đỗ Minh Triết",
  "Trịnh Thu Hương",
  "Nguyễn Bá Khiêm",
  "Lê Quốc Khánh",
  "Phạm Thị Diễm",
  "Trần Hữu Tài",
  "Vũ Minh Hiếu",
  "Đặng Văn Lộc",
  "Bùi Ngọc Ánh",
  "Ngô Thị Quỳnh",
  "Đỗ Anh Khoa",
];

const fixtures = Array.from({ length: 50 }, (_, index) => {
  const ordinal = String(index + 1).padStart(3, "0");
  return {
    id: 4 + index,
    name: fixtureNames[index] ?? `Sinh viên ${ordinal}`,
    email: `sv${ordinal}@uit.edu.vn`,
    role: "STUDENT" as const,
  };
});

// Programme code in the MSSV -> class name. 52/56 are read as KTPM/KHMT; adjust
// this one map if UIT uses a different code for a cohort.
const classNameByPrefix: Record<string, string> = {
  "2552": "KTPM2025",
  "2556": "KHMT2025",
  "2652": "KTPM2026",
  "2656": "KHMT2026",
};

const studentIdPrefixes = ["2552", "2556", "2652", "2656"] as const;

// Deterministic MSSV: round-robin prefix + 4-digit suffix; 7919 is coprime with 10_000, so suffixes never repeat.
const mssvFor = (index: number): string =>
  `${studentIdPrefixes[index % studentIdPrefixes.length]}${String((index * 7919 + 1234) % 10_000).padStart(4, "0")}`;

function profileFor(index: number) {
  const studentId = mssvFor(index);
  return {
    studentId,
    className: classNameByPrefix[studentId.slice(0, 4)] ?? "KTPM2025",
  };
}

const studentProfiles = [
  { userId: 1, ...profileFor(0), departmentId: 1 },
  ...fixtures.map((user, index) => ({
    userId: user.id,
    ...profileFor(index + 1),
    departmentId: null,
  })),
];

const studentIdByUserId = new Map(studentProfiles.map((profile) => [profile.userId, profile.studentId]));
const userIdByStudentId = new Map(studentProfiles.map((profile) => [profile.studentId, profile.userId]));

// Real clubs from the UIT directory (uit.edu.vn/bai-viet/gioi-thieu-cac-cau-lac-bo-doi-nhom-cua-uit)
// plus the W1 security club announcement; descriptions are shortened official copy.
const clubSeeds = [
  { id: 1, name: "CLB Lập trình Web – WebDev Studios", logoUrl: "/webdev.png", status: "APPROVED" as const, description: "Câu lạc bộ học thuật trực thuộc Hội Sinh viên UIT, thành lập cuối năm 2018: training lập trình Web, làm dự án thật và tổ chức cuộc thi WebDev Adventure." },
  { id: 2, name: "CS-UIT AI Club", logoUrl: "/ai-club.png", status: "APPROVED" as const, description: "Câu lạc bộ Trí tuệ Nhân tạo trực thuộc Khoa Khoa học Máy tính, sinh hoạt về học máy, thị giác máy tính và NLP; từng vô địch Hội thi Trí tuệ Nhân tạo TP.HCM và NVIDIA AI Challenge." },
  { id: 3, name: "CLB An toàn thông tin UIT (W1 – UIT InSecLab)", logoUrl: "https://inseclab.uit.edu.vn/upload/2026/07/UITIS2-logo-512-512-1.png", status: "APPROVED" as const, description: "Câu lạc bộ an toàn thông tin của UIT, luyện CTF và nghiên cứu chuyên sâu Pwnable, Reverse Engineering; đội thi đấu dưới tên Wanna.W1n." },
  { id: 4, name: "UIT Open English Club (OEC)", logoUrl: "/open_english_club.jpeg", status: "APPROVED" as const, description: "Câu lạc bộ học thuật tiếng Anh của UIT với talkshow All Ears, chuỗi WordsByDay và các chương trình luyện nói, thi học thuật." },
  { id: 5, name: "UIT Media", logoUrl: "/uit_media.jpg", status: "APPROVED" as const, description: "Câu lạc bộ truyền thông của trường (thành lập 20/4/2024), phụ trách nhiếp ảnh, làm phim, thiết kế và truyền thông cho các sự kiện lớn của UIT." },
  { id: 6, name: "CLB Sách và Hành động UIT (BAIT)", logoUrl: "/clb_sach_va_hanh_dong.jpg", status: "PENDING" as const, description: "Câu lạc bộ lan toả văn hoá đọc gắn với thể thao; tổ chức Hội sách thường niên, giải chạy ảo và các buổi chia sẻ sách." },
];

/** 51 students: the demo account plus the 50 fixtures. */
const studentIds = [1, ...fixtures.map((user) => user.id)];

type MembershipSeed = {
  id: number;
  clubId: number;
  userId: number;
  status: "PENDING" | "ACTIVE";
  position: "MEMBER" | "OFFICER" | "OWNER";
  joinedAt: Date | null;
};

const memberships: MembershipSeed[] = [];
let membershipId = 1;

function addMembership(
  clubId: number,
  userId: number,
  status: MembershipSeed["status"],
  position: MembershipSeed["position"],
  joinedAt: Date | null = null,
): void {
  memberships.push({ id: membershipId, clubId, userId, status, position, joinedAt });
  membershipId += 1;
}

// Club 1: demo student is the officer, 10 active members, 3 pending applications.
addMembership(1, 1, "ACTIVE", "OFFICER", day(-120));
for (const userId of studentIds.slice(1, 11)) {
  addMembership(1, userId, "ACTIVE", "MEMBER", day(-100));
}
for (const userId of studentIds.slice(11, 14)) {
  addMembership(1, userId, "PENDING", "MEMBER");
}

// Club 2: demo student is a plain member, plus 7 others.
addMembership(2, 1, "ACTIVE", "MEMBER", day(-90));
for (const userId of studentIds.slice(14, 21)) {
  addMembership(2, userId, "ACTIVE", "MEMBER", day(-70));
}

// Clubs 3-5 are filled to the counts in docs/seed-data.md; club 6 has none.
for (const userId of studentIds.slice(21, 27)) {
  addMembership(3, userId, "ACTIVE", "MEMBER", day(-60));
}
for (const userId of studentIds.slice(27, 32)) {
  addMembership(4, userId, "ACTIVE", "MEMBER", day(-50));
}
for (const userId of studentIds.slice(32, 39)) {
  addMembership(5, userId, "ACTIVE", "MEMBER", day(-40));
}

/** Six CLUB organizers (ids 1-6) plus one DEPARTMENT organizer (id 7). No USER organizer. */
const organizers = [
  ...clubSeeds.map((club) => ({ id: club.id, type: "CLUB" as const, clubId: club.id })),
  { id: 7, type: "DEPARTMENT" as const, departmentId: 1 },
];

type EventSeed = {
  id: number;
  name: string;
  organizerId: number;
  status: "DRAFT" | "PUBLISHED" | "ONGOING" | "ENDED" | "CANCELLED";
  offset: number;
  capacity: number;
  points: number;
  location: string;
};

const eventSeeds: EventSeed[] = [
  { id: 1, name: "Workshop Git & GitHub", organizerId: 1, status: "PUBLISHED", offset: 5, capacity: 100, points: 5, location: "Phòng B116" },
  { id: 2, name: "Talkshow: AI trong học tập", organizerId: 2, status: "PUBLISHED", offset: 12, capacity: 200, points: 4, location: "Hội trường E" },
  { id: 3, name: "Workshop Kiểm thử phần mềm", organizerId: 1, status: "PUBLISHED", offset: 20, capacity: 30, points: 8, location: "Phòng E8.3" },
  { id: 4, name: "Ngày hội CLB UIT", organizerId: 7, status: "ENDED", offset: -2, capacity: 500, points: 6, location: "Sảnh tầng 1 tòa nhà A" },
  { id: 5, name: "Seminar: An toàn thông tin", organizerId: 3, status: "PUBLISHED", offset: 34, capacity: 1, points: 4, location: "Phòng C106" },
  { id: 6, name: "Lớp học Python cơ bản", organizerId: 1, status: "DRAFT", offset: 40, capacity: 40, points: 2, location: "Phòng A104" },
  { id: 7, name: "Gala Kết nối UIT", organizerId: 5, status: "PUBLISHED", offset: 50, capacity: 300, points: 10, location: "Hội trường E12" },
  { id: 8, name: "Hội thảo Khoa học sinh viên", organizerId: 7, status: "ENDED", offset: -19, capacity: 150, points: 6, location: "Hội trường A" },
  { id: 9, name: "Seminar: Bảo mật ứng dụng web", organizerId: 3, status: "PUBLISHED", offset: 8, capacity: 60, points: 7, location: "Phòng B508" },
  { id: 10, name: "Chia sẻ du học & thực tập", organizerId: 4, status: "PUBLISHED", offset: 15, capacity: 80, points: 3, location: "Phòng A106" },
  { id: 11, name: "Workshop UI/UX cơ bản", organizerId: 5, status: "PUBLISHED", offset: 18, capacity: 50, points: 4, location: "Phòng D105" },
  { id: 12, name: "Workshop Xây dựng mô hình AI", organizerId: 2, status: "PUBLISHED", offset: 26, capacity: 40, points: 8, location: "Phòng E4.1" },
  { id: 13, name: "Workshop Kỹ năng thuyết trình", organizerId: 1, status: "CANCELLED", offset: 7, capacity: 100, points: 5, location: "Phòng E1.1" },
  { id: 14, name: "Workshop: Kỹ năng đọc sách hiệu quả", organizerId: 6, status: "DRAFT", offset: 30, capacity: 70, points: 5, location: "Phòng A104" },
];

/**
 * Curated topics. Eight is enough to filter a semester of seminars, and the
 * admin console owns this list.
 */
const tagSeeds = [
  { id: 1, name: "AI & Dữ liệu", slug: "ai-data", sortOrder: 1 },
  { id: 2, name: "Bảo mật", slug: "security", sortOrder: 2 },
  { id: 3, name: "Lập trình & Kỹ thuật phần mềm", slug: "software", sortOrder: 3 },
  { id: 4, name: "Kỹ năng mềm", slug: "soft-skills", sortOrder: 4 },
  { id: 5, name: "Khởi nghiệp", slug: "startup", sortOrder: 5 },
  { id: 6, name: "Nghề nghiệp & Thực tập", slug: "career", sortOrder: 6 },
  { id: 7, name: "Nghiên cứu & Học thuật", slug: "research", sortOrder: 7 },
  { id: 8, name: "Sức khỏe tinh thần", slug: "wellbeing", sortOrder: 8 },
];

/** event id -> tag ids, at most three per event. */
const eventTagSeeds: { eventId: number; tagIds: number[] }[] = [
  { eventId: 1, tagIds: [3] },
  { eventId: 2, tagIds: [1, 7] },
  { eventId: 3, tagIds: [3] },
  { eventId: 4, tagIds: [4] },
  { eventId: 5, tagIds: [2] },
  { eventId: 6, tagIds: [3] },
  { eventId: 7, tagIds: [4] },
  { eventId: 8, tagIds: [7] },
  { eventId: 9, tagIds: [2, 3] },
  { eventId: 10, tagIds: [6] },
  { eventId: 11, tagIds: [3, 4] },
  { eventId: 12, tagIds: [1] },
  { eventId: 13, tagIds: [4] },
  { eventId: 14, tagIds: [3] },
];

const eventTags = eventTagSeeds.flatMap((entry) =>
  entry.tagIds.map((tagId) => ({ eventId: entry.eventId, tagId })),
);

/** The demo student follows two topics and one club, so the bell has content. */
const userTagSeeds = [
  { userId: 1, tagId: 1 },
  { userId: 1, tagId: 6 },
];

const followedUnitSeeds = [{ userId: 1, clubId: 2 }];

const events = eventSeeds.map((event) => {
  const startTime = day(event.offset);
  return {
    id: event.id,
    name: event.name,
    organizerId: event.organizerId,
    status: event.status,
    startTime,
    endTime: new Date(startTime.getTime() + 2 * 60 * 60 * 1000),
    location: event.location,
    trainingPoints: event.points,
    capacity: event.capacity,
    registrationDeadline: day(event.offset - 2),
  };
});

const eventById = new Map(events.map((event) => [event.id, event]));

type RegistrationSeed = {
  id: number;
  eventId: number;
  userId: number;
  status: "REGISTERED" | "WAITLISTED";
  qrToken: string | null;
  checkedInAt: Date | null;
  checkedInBy: number | null;
  createdAt: Date;
};

const registrations: RegistrationSeed[] = [];
let registrationId = 1;

function addRegistrations(
  eventId: number,
  userIds: number[],
  options: {
    status?: RegistrationSeed["status"];
    checkedInAt?: Date;
    createdAt?: Date;
  } = {},
): void {
  const status = options.status ?? "REGISTERED";
  const baseCreatedAt = options.createdAt ?? day(-3);

  userIds.forEach((userId, index) => {
    registrations.push({
      id: registrationId,
      eventId,
      userId,
      status,
      // Only an active ticket carries a QR token, and it is crypto-random:
      // never derived from the id and never stored for waitlisted rows.
      qrToken: status === "REGISTERED" ? randomBytes(32).toString("hex") : null,
      checkedInAt: options.checkedInAt ?? null,
      checkedInBy: options.checkedInAt ? STAFF_USER_ID : null,
      // Distinct, ascending timestamps keep waitlist promotion deterministic.
      createdAt: new Date(baseCreatedAt.getTime() + index * 60_000),
    });
    registrationId += 1;
  });
}

// Event 1: the demo student holds a valid ticket, plus 20 others.
addRegistrations(1, studentIds.slice(0, 21));
// Event 2: 30 registrations, excluding the demo student so their upcoming
// tickets stay at exactly one active ticket plus one waitlist entry.
addRegistrations(2, studentIds.slice(1, 31));
// Event 3: exactly full, and 5 waitlisted with the demo student first in line.
addRegistrations(3, studentIds.slice(1, 31));
addRegistrations(3, [...studentIds.slice(0, 1), ...studentIds.slice(31, 35)], {
  status: "WAITLISTED",
  createdAt: hoursAgo(1),
});
// Event 4: 40 registrations, 25 of them checked in on the event day.
addRegistrations(4, studentIds.slice(1, 26), { checkedInAt: day(-2) });
addRegistrations(4, studentIds.slice(26, 41));
// Event 5: capacity 1, one seat taken.
addRegistrations(5, studentIds.slice(41, 42));
// Event 8: the demo student attended.
addRegistrations(8, studentIds.slice(0, 1), { checkedInAt: day(-19) });

/**
 * Points come only from checked-in registrations for events 4 and 8. The
 * semester comes from the shared helper so seed data and check-in agree.
 * That also satisfies the rule "every checked-in registration has exactly one
 * log".
 */
const trainingPointLogs = registrations
  .filter((registration) => registration.checkedInAt !== null)
  .map((registration, index) => {
    const event = eventById.get(registration.eventId);
    const studentId = studentIdByUserId.get(registration.userId);
    if (!event || !studentId) {
      throw new Error(`Seed bug: missing event or student for registration ${registration.id}`);
    }
    return {
      id: index + 1,
      studentId,
      eventId: registration.eventId,
      points: event.trainingPoints,
      semester: semesterFor(event.startTime),
      createdAt: registration.checkedInAt ?? now,
    };
  });

function assertInvariant(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`Seed invariant failed: ${message}`);
  }
}

async function main(): Promise<void> {
  const demoPassword = process.env[DEMO_PASSWORD_VAR];
  const allowReset = process.env[RESET_VAR];
  const target = describeTarget(process.env.DATABASE_URL);

  // Both guards run before any database access, so a missing value cannot
  // delete anything. The password itself is never printed.
  if (!demoPassword) {
    stop(`${DEMO_PASSWORD_VAR} is required; refusing to touch ${target}`);
  }
  if (allowReset !== "yes") {
    stop(`${RESET_VAR} must be exactly "yes"; refusing to delete data in ${target}`);
  }

  console.log(`[seed] target: ${target}`);
  console.log("[seed] this run will DELETE all application data in the target database");

  // Hash once, reuse for all 53 users. Hashing inside the transaction would eat
  // the 30-second window.
  const passwordHash = await bcrypt.hash(demoPassword, BCRYPT_COST);

  const counts = await prisma.$transaction(
    async (tx) => {
      await tx.trainingPointLog.deleteMany();
      await tx.registration.deleteMany();
      await tx.followedUnit.deleteMany();
      await tx.userTag.deleteMany();
      await tx.tag.deleteMany();
      await tx.event.deleteMany();
      await tx.organizer.deleteMany();
      await tx.clubMember.deleteMany();
      await tx.studentProfile.deleteMany();
      await tx.departmentStaff.deleteMany();
      await tx.club.deleteMany();
      await tx.department.deleteMany();
      await tx.user.deleteMany();

      await tx.department.createMany({ data: departments });
      await tx.user.createMany({
        data: [...demoUsers, ...fixtures].map((user) => ({ ...user, passwordHash })),
      });
      await tx.studentProfile.createMany({ data: studentProfiles });
      await tx.departmentStaff.createMany({ data: [{ userId: STAFF_USER_ID, departmentId: 1 }] });
      await tx.club.createMany({ data: clubSeeds });
      await tx.clubMember.createMany({ data: memberships });
      await tx.organizer.createMany({ data: organizers });
      await tx.tag.createMany({ data: tagSeeds });
      await tx.event.createMany({ data: events });
      await tx.eventTag.createMany({ data: eventTags });
      await tx.userTag.createMany({ data: userTagSeeds });
      await tx.followedUnit.createMany({ data: followedUnitSeeds });
      await tx.registration.createMany({ data: registrations });
      await tx.trainingPointLog.createMany({ data: trainingPointLogs });

      const summary = {
        users: await tx.user.count(),
        student_profiles: await tx.studentProfile.count(),
        departments: await tx.department.count(),
        department_staff: await tx.departmentStaff.count(),
        clubs: await tx.club.count(),
        club_members: await tx.clubMember.count(),
        organizers: await tx.organizer.count(),
        events: await tx.event.count(),
        registrations: await tx.registration.count(),
        training_point_logs: await tx.trainingPointLog.count(),
        tags: await tx.tag.count(),
        event_tags: await tx.eventTag.count(),
      };

      assertInvariant(summary.users === 53, `expected 53 users, got ${summary.users}`);
      assertInvariant(
        (await tx.user.count({ where: { role: "STAFF" } })) === 1,
        "expected exactly one STAFF account",
      );
      assertInvariant(
        (await tx.user.count({ where: { role: "ADMIN" } })) === 1,
        "expected exactly one ADMIN account",
      );
      assertInvariant(summary.clubs === 6, `expected 6 clubs, got ${summary.clubs}`);
      assertInvariant(summary.events === 14, `expected 14 events, got ${summary.events}`);
      assertInvariant(summary.tags === 8, `expected 8 tags, got ${summary.tags}`);
      assertInvariant(summary.department_staff === 1, "expected exactly one department_staff row");

      const profiles = await tx.studentProfile.findMany({ select: { studentId: true } });
      assertInvariant(
        profiles.every((profile) => /^\d{8}$/.test(profile.studentId)),
        "every student_profiles.student_id must be exactly eight digits",
      );

      const organizerTypes = await tx.organizer.groupBy({ by: ["type"], _count: { _all: true } });
      const organizerCount = (type: string) =>
        organizerTypes.find((group) => group.type === type)?._count._all ?? 0;
      assertInvariant(organizerCount("CLUB") === 6, "expected 6 CLUB organizers");
      assertInvariant(organizerCount("DEPARTMENT") === 1, "expected 1 DEPARTMENT organizer");
      assertInvariant(organizerCount("USER") === 0, "expected no USER organizer");

      const event3 = await tx.registration.groupBy({
        by: ["status"],
        where: { eventId: 3 },
        _count: { _all: true },
      });
      const event3Count = (status: string) =>
        event3.find((group) => group.status === status)?._count._all ?? 0;
      assertInvariant(event3Count("REGISTERED") === 30, "event 3 needs 30 REGISTERED rows");
      assertInvariant(event3Count("WAITLISTED") === 5, "event 3 needs 5 WAITLISTED rows");

      assertInvariant(
        (await tx.registration.count({ where: { eventId: 4 } })) === 40,
        "event 4 needs 40 registrations",
      );
      assertInvariant(
        (await tx.registration.count({ where: { eventId: 4, checkedInAt: { not: null } } })) === 25,
        "event 4 needs 25 check-ins",
      );

      const checkedIn = await tx.registration.findMany({
        where: { checkedInAt: { not: null } },
        select: { userId: true, eventId: true },
      });
      assertInvariant(
        checkedIn.length === summary.training_point_logs,
        "every checked-in registration needs exactly one training_point_logs row",
      );

      const logs = await tx.trainingPointLog.findMany({
        select: {
          studentId: true,
          eventId: true,
          semester: true,
          event: { select: { startTime: true } },
        },
      });
      const checkedInPairs = new Set(checkedIn.map((row) => `${row.userId}:${row.eventId}`));
      const logPairs = new Set(
        logs.map((row) => `${userIdByStudentId.get(row.studentId)}:${row.eventId}`),
      );
      assertInvariant(
        logPairs.size === checkedInPairs.size &&
          [...checkedInPairs].every((pair) => logPairs.has(pair)),
        "training logs must point at checked-in registrations only",
      );

      assertInvariant(
        logs.every((row) => row.semester === semesterFor(row.event.startTime)),
        "training_point_logs.semester must equal semesterFor(event.startTime)",
      );

      assertInvariant(
        (await tx.registration.count({ where: { status: "REGISTERED", qrToken: null } })) === 0,
        "every REGISTERED ticket needs a QR token",
      );
      assertInvariant(
        (await tx.registration.count({ where: { status: { not: "REGISTERED" }, qrToken: { not: null } } })) === 0,
        "only REGISTERED tickets may carry a QR token",
      );

      const qrTokens = (
        await tx.registration.findMany({
          where: { status: "REGISTERED" },
          select: { qrToken: true },
        })
      ).map((row) => row.qrToken);
      assertInvariant(new Set(qrTokens).size === qrTokens.length, "QR tokens must be unique");

      const waitlistedTimes = (
        await tx.registration.findMany({
          where: { status: "WAITLISTED" },
          select: { createdAt: true },
        })
      ).map((row) => row.createdAt.getTime());
      assertInvariant(
        new Set(waitlistedTimes).size === waitlistedTimes.length,
        "WAITLISTED created_at values must be distinct for deterministic promotion",
      );

      return summary;
    },
    { timeout: TRANSACTION_TIMEOUT_MS },
  );

  console.log("[seed] row counts:", counts);
  console.log(`[seed] demo accounts (password comes from ${DEMO_PASSWORD_VAR}):`);
  for (const user of demoUsers) {
    console.log(`  ${user.email}  ${user.role}`);
  }
}

await main()
  .catch((error: unknown) => {
    console.error("[seed] failed, transaction rolled back:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

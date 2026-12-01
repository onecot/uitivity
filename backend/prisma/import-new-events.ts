/**
 * Adds the events found in `data/new_*.md` (Nov 2026 sweep) as managed events.
 *
 * Safety: dry run by default; `--apply` writes; skips a row when the same name
 * and start time already exists; localhost only; never deletes anything.
 *
 * Run: npm run db:import-new-events            (dry run)
 *      npm run db:import-new-events -- --apply (write)
 */
import { prisma } from "../src/config/prisma.ts";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);
const apply = new Set(process.argv.slice(2)).has("--apply");

type Row = {
  name: string;
  organizer: string;
  partnerName: string | null;
  /** Vietnam wall clock, e.g. 2026-12-03T14:00 */
  startsAt: string;
  endsAt: string | null;
  deadline: string;
  format: "OFFLINE" | "ONLINE" | "HYBRID";
  location: string;
  description: string;
  capacity: number | null;
  points: number;
  status: "PUBLISHED" | "ENDED";
  sourceUrl: string;
  tags: string[];
};

const ROWS: Row[] = [
  {
    name: "Seminar CoSR và xu hướng tự động hoá thiết kế điện tử",
    organizer: "Đối tác bên ngoài",
    partnerName: "CoSR",
    startsAt: "2026-12-03T14:00",
    endsAt: null,
    deadline: "2026-12-02T23:59",
    format: "OFFLINE",
    location: "Hội trường E, Trường Đại học Công nghệ Thông tin",
    description:
      "Seminar giới thiệu CoSR và xu hướng tự động hoá thiết kế điện tử (EDA): cách các công cụ tự động thay đổi quy trình thiết kế chip và kỹ năng sinh viên CNTT cần chuẩn bị. Dành cho sinh viên quan tâm phần cứng, bán dẫn và thiết kế vi mạch.",
    capacity: 80,
    points: 5,
    status: "PUBLISHED",
    sourceUrl:
      "https://forum.uit.edu.vn/t/moi-sinh-vien-du-seminar-cosr-va-xu-huong-tu-dong-hoa-thiet-ke-dien-tu/165239",
    tags: ["research", "software"],
  },
  {
    name: "Workshop: Cách cân bằng giữa HỌC và CHƠI hiệu quả",
    organizer: "Phòng Công tác Sinh viên",
    partnerName: null,
    startsAt: "2026-11-28T08:30",
    endsAt: "2026-11-28T11:00",
    deadline: "2026-11-28T08:30",
    format: "HYBRID",
    location: "Hội trường nhà E3 (KTX Khu B, ĐHQG-HCM) và Zoom",
    description:
      "Workshop giúp sinh viên cân bằng giữa việc học và các hoạt động giải trí: quản lý thời gian, đặt ưu tiên và tránh kiệt sức trong học kỳ. Tổ chức trực tiếp tại KTX Khu B, có tham gia trực tuyến qua Zoom.",
    capacity: 100,
    points: 5,
    status: "ENDED",
    sourceUrl:
      "https://forum.uit.edu.vn/t/workshop-cach-can-bang-giua-hoc-va-choi-hieu-qua-offline-tai-ktx-va-online/165223",
    tags: ["soft-skills", "wellbeing"],
  },
  {
    name: "Momo Office Tour – Mock Interview Day",
    organizer: "Đối tác bên ngoài",
    partnerName: "MoMo",
    startsAt: "2026-12-03T14:00",
    endsAt: "2026-12-03T16:30",
    deadline: "2026-12-02T23:59",
    format: "OFFLINE",
    location: "Văn phòng MoMo, tầng 6, tòa nhà Phú Mỹ Hưng, 8 Hoàng Văn Thái, TP.HCM",
    description:
      "MoMo mời 25 sinh viên UIT tham quan văn phòng và tham gia Mock Interview Day: trải nghiệm phỏng vấn thử với người làm tuyển dụng, nhận góp ý CV và tìm hiểu môi trường làm việc. Số lượng giới hạn, cần đăng ký trước.",
    capacity: 25,
    points: 0,
    status: "PUBLISHED",
    sourceUrl:
      "https://forum.uit.edu.vn/t/tham-quan-van-phong-momo-mock-interview-day/165275",
    tags: ["career"],
  },
  {
    name: "Nền tảng của bảo mật an toàn lượng tử",
    organizer: "Đối tác bên ngoài",
    partnerName: "HPT TechForce Center",
    startsAt: "2026-12-16T08:00",
    endsAt: "2026-12-17T17:00",
    deadline: "2026-12-15T23:59",
    format: "HYBRID",
    location: "Trực tuyến và trực tiếp (thông tin gửi sau khi đăng ký)",
    description:
      "Khóa học 2 ngày về nền tảng bảo mật an toàn lượng tử: các nguy cơ của máy tính lượng tử với mật mã hiện tại, mật mã hậu lượng tử và hướng chuẩn bị cho hệ thống mạng. Hoàn thành khóa học được cấp chứng nhận.",
    capacity: 100,
    points: 0,
    status: "PUBLISHED",
    sourceUrl:
      "https://www.facebook.com/HPTTechForceCenter/posts/pfbid0yWwuhgvUibTKWFZZQU62NKykdy9vo1Zj7kswXSHUsNAPFz9AhghXEL5f4Yzrd6Z9l",
    tags: ["security"],
  },
  {
    name: "NT409 Seminar 1: Quantum Computing for Networked Systems",
    organizer: "Khoa Mạng máy tính và Truyền thông",
    partnerName: null,
    startsAt: "2026-11-26T10:00",
    endsAt: "2026-11-26T11:30",
    deadline: "2026-11-26T10:00",
    format: "OFFLINE",
    location: "Phòng C305, Trường Đại học Công nghệ Thông tin",
    description:
      "Buổi seminar đầu tiên của môn NT409: điện toán lượng tử cho các hệ thống mạng, từ khái niệm cơ bản đến tác động lên giao thức và bảo mật mạng hiện nay.",
    capacity: 60,
    points: 5,
    status: "ENDED",
    sourceUrl:
      "https://www.facebook.com/uit.nc/posts/pfbid02WyxJGbBTz6vVqPD4xz3N6fEETLNjCSJZqHmHth5bZdTkueL52rSZ1UfP5GXzaFeBl",
    tags: ["research", "security"],
  },
  {
    name: "UIT TALK 2026: Học tiếng Anh, rinh quà xịn cùng DOL English",
    organizer: "Trường Đại học Công nghệ Thông tin",
    partnerName: "DOL English",
    startsAt: "2026-12-02T13:30",
    endsAt: "2026-12-02T16:30",
    deadline: "2026-12-01T23:59",
    format: "OFFLINE",
    location: "Hội trường E, Trường Đại học Công nghệ Thông tin",
    description:
      "UIT Talk 2026 cùng DOL English: chia sẻ cách học và luyện tiếng Anh hiệu quả cho sinh viên CNTT, giao lưu và nhận quà tại chỗ. Đăng ký qua link của trường.",
    capacity: 100,
    points: 5,
    status: "PUBLISHED",
    sourceUrl:
      "https://www.facebook.com/UIT.Fanpage/posts/pfbid0yAxn5qSpfVgnUbNWRFuGXRc1za1B5DDcDX8zoCaizn5xVqUTRLdcuAjnt4XTjysDl",
    tags: ["soft-skills"],
  },
  {
    name: "UIT TALK 2026: Level Up – Từ sinh viên đến kỹ sư thời AI cùng Fujinet",
    organizer: "Trường Đại học Công nghệ Thông tin",
    partnerName: "Fujinet",
    startsAt: "2026-12-04T09:30",
    endsAt: "2026-12-04T11:30",
    deadline: "2026-12-03T23:59",
    format: "OFFLINE",
    location: "Hội trường E, Trường Đại học Công nghệ Thông tin",
    description:
      "UIT Talk 2026 cùng Fujinet: kỹ năng và lộ trình từ sinh viên IT đến kỹ sư phần mềm trong thời AI, góc nhìn từ nhà tuyển dụng và phần hỏi đáp.",
    capacity: 100,
    points: 5,
    status: "PUBLISHED",
    sourceUrl:
      "https://www.facebook.com/UIT.Fanpage/posts/pfbid02NYb4GncNMVRKYHvJtwWE4GCUKgqFbHTUBMrK65EKms455tXNgV8teANH6CYt44r4l",
    tags: ["career", "ai-data"],
  },
];

/** Vietnam is UTC+7 with no daylight saving time. */
function toUtc(local: string): Date {
  return new Date(`${local}:00+07:00`);
}

function describeTarget(raw: string | undefined): string {
  if (!raw) throw new Error("DATABASE_URL is required");
  const url = new URL(raw);
  return `${url.hostname}:${url.port || "3306"}/${url.pathname.replace(/^\//, "")}`;
}

async function main(): Promise<void> {
  const raw = process.env.DATABASE_URL;
  const target = describeTarget(raw);
  const host = new URL(raw ?? "").hostname;
  if (!LOCAL_HOSTS.has(host)) {
    throw new Error(`refusing remote host ${host}; run this import against localhost`);
  }
  console.log(`[import-new-events] target ${target} (${apply ? "apply" : "dry run"})`);

  const department = await prisma.department.findMany({ select: { id: true, name: true } });
  const byName = new Map(department.map((row) => [row.name, row.id]));
  const tags = await prisma.tag.findMany({ select: { id: true, slug: true } });
  const tagBySlug = new Map(tags.map((row) => [row.slug, row.id]));

  for (const row of ROWS) {
    const startTime = toUtc(row.startsAt);
    const existing = await prisma.event.findFirst({
      where: { name: row.name, startTime },
      select: { id: true },
    });
    if (existing) {
      console.log(`  skip    ${row.name} (already #${existing.id})`);
      continue;
    }

    const departmentId = byName.get(row.organizer);
    if (!departmentId) {
      throw new Error(`organizer unit "${row.organizer}" does not exist`);
    }
    const organizer =
      (await prisma.organizer.findFirst({
        where: { type: "DEPARTMENT", departmentId },
        select: { id: true },
      })) ??
      (apply
        ? await prisma.organizer.create({
            data: { type: "DEPARTMENT", departmentId },
            select: { id: true },
          })
        : { id: -1 });

    console.log(
      `  create  ${row.startsAt}  ${row.name}  (${row.organizer}, ${row.points} điểm, ${row.capacity ?? "∞"} chỗ)`,
    );

    if (!apply) continue;

    const event = await prisma.event.create({
      data: {
        name: row.name,
        description: row.description,
        organizerId: organizer.id,
        status: row.status,
        startTime,
        endTime: row.endsAt ? toUtc(row.endsAt) : null,
        location: row.location,
        trainingPoints: row.points,
        capacity: row.capacity,
        registrationDeadline: toUtc(row.deadline),
        sourceUrl: row.sourceUrl,
        partnerName: row.partnerName,
      },
      select: { id: true },
    });

    const tagIds = row.tags.map((slug) => tagBySlug.get(slug)).filter((id): id is number => !!id);
    if (tagIds.length > 0) {
      await prisma.eventTag.createMany({
        data: tagIds.map((tagId) => ({ eventId: event.id, tagId })),
        skipDuplicates: true,
      });
    }
  }

  if (!apply) {
    console.log("[import-new-events] dry run only; pass --apply to write");
  } else {
    console.log(`[import-new-events] events in database: ${await prisma.event.count()}`);
  }
}

main()
  .catch((error: unknown) => {
    console.error("[import-new-events] failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

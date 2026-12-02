import { Prisma } from "../../generated/prisma/client.ts";
import { prisma } from "../config/prisma.ts";
import { publicUserSelect } from "./user.model.ts";

/** Admin-only queries. Nothing here is reachable without the ADMIN role. */

const adminClubSelect = {
  id: true,
  name: true,
  description: true,
  logoUrl: true,
  status: true,
  createdAt: true,
  _count: { select: { members: { where: { status: "ACTIVE" as const } } } },
  members: {
    where: { status: "ACTIVE" as const },
    orderBy: [{ position: "desc" as const }, { joinedAt: "asc" as const }],
    select: {
      position: true,
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          studentProfile: { select: { studentId: true } },
        },
      },
    },
  },
} satisfies Prisma.ClubSelect;

export function listClubsByStatus(status: "PENDING" | "APPROVED" | "REJECTED") {
  return prisma.club.findMany({
    where: { status },
    orderBy: { createdAt: "asc" },
    select: adminClubSelect,
  });
}

export function findClub(id: number) {
  return prisma.club.findUnique({ where: { id }, select: { id: true, status: true } });
}

export function findAdminClubById(id: number) {
  return prisma.club.findUnique({ where: { id }, select: adminClubSelect });
}

export function updateClub(
  id: number,
  data: { status?: "APPROVED" | "REJECTED"; logoUrl?: string | null },
) {
  return prisma.club.update({ where: { id }, data, select: adminClubSelect });
}

export function upsertActiveClubMember(
  clubId: number,
  userId: number,
  position: "OWNER" | "OFFICER" | "MEMBER",
) {
  return prisma.clubMember.upsert({
    where: { clubId_userId: { clubId, userId } },
    create: {
      clubId,
      userId,
      status: "ACTIVE",
      position,
      joinedAt: new Date(),
    },
    update: {
      status: "ACTIVE",
      position,
      joinedAt: new Date(),
      leftAt: null,
    },
    select: {
      position: true,
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          studentProfile: { select: { studentId: true } },
        },
      },
    },
  });
}

export function removeActiveClubMember(clubId: number, userId: number) {
  return prisma.clubMember.updateMany({
    where: { clubId, userId, status: "ACTIVE" },
    data: { status: "LEFT", leftAt: new Date() },
  });
}

export function listDepartments() {
  return prisma.department.findMany({
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      logoUrl: true,
      staff: {
        select: { user: { select: { id: true, name: true, email: true, role: true } } },
      },
    },
  });
}

export function findDepartment(id: number) {
  return prisma.department.findUnique({ where: { id }, select: { id: true, name: true } });
}

export function setDepartmentLogo(id: number, logoUrl: string | null) {
  return prisma.department.update({
    where: { id },
    data: { logoUrl },
    select: { id: true, logoUrl: true },
  });
}

export function findUserByEmail(email: string) {
  return prisma.user.findUnique({
    where: { email },
    select: { id: true, name: true, email: true, role: true },
  });
}

export function addDepartmentStaff(departmentId: number, userId: number) {
  return prisma.departmentStaff.create({ data: { departmentId, userId }, select: { userId: true } });
}

export function removeDepartmentStaff(departmentId: number, userId: number) {
  return prisma.departmentStaff.deleteMany({ where: { departmentId, userId } });
}

export function promoteToStaff(userId: number) {
  return prisma.user.update({ where: { id: userId }, data: { role: "STAFF" }, select: { id: true } });
}

export function listAllEvents({
  status,
  search,
  skip,
  take,
}: {
  status?: "DRAFT" | "PUBLISHED" | "ONGOING" | "ENDED" | "CANCELLED";
  search?: string;
  skip: number;
  take: number;
}) {
  const where: Prisma.EventWhereInput = {
    ...(status ? { status } : {}),
    ...(search ? { name: { contains: search } } : {}),
  };

  return prisma.$transaction([
    prisma.event.findMany({
      where,
      orderBy: { startTime: "desc" },
      skip,
      take,
      select: {
        id: true,
        name: true,
        status: true,
        startTime: true,
        endTime: true,
        location: true,
        capacity: true,
        organizer: {
          select: {
            type: true,
            club: { select: { name: true } },
            department: { select: { name: true } },
            user: { select: { name: true } },
          },
        },
        _count: { select: { registrations: { where: { status: "REGISTERED" as const } } } },
      },
    }),
    prisma.event.count({ where }),
  ]);
}

export function listUsers({
  search,
  role,
  skip,
  take,
}: {
  search?: string;
  role?: "STUDENT" | "STAFF" | "ADMIN";
  skip: number;
  take: number;
}) {
  const where: Prisma.UserWhereInput = {
    ...(role ? { role } : {}),
    ...(search
      ? { OR: [{ name: { contains: search } }, { email: { contains: search } }] }
      : {}),
  };

  return prisma.$transaction([
    prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take,
      select: publicUserSelect,
    }),
    prisma.user.count({ where }),
  ]);
}

export function updateUserRole(id: number, role: "STUDENT" | "STAFF" | "ADMIN") {
  return prisma.user.update({ where: { id }, data: { role }, select: publicUserSelect });
}

export function createUserWithRole(data: {
  name: string;
  email: string;
  passwordHash: string;
  role: "STUDENT" | "STAFF" | "ADMIN";
  studentId?: string;
  className?: string;
}) {
  return prisma.user.create({
    data: {
      name: data.name,
      email: data.email,
      passwordHash: data.passwordHash,
      role: data.role,
      ...(data.studentId
        ? {
            studentProfile: {
              create: { studentId: data.studentId, className: data.className ?? null },
            },
          }
        : {}),
    },
    select: publicUserSelect,
  });
}

import bcrypt from "bcrypt";
import { BCRYPT_COST } from "../config/auth.ts";
import { ApiError } from "../middlewares/error-handler.ts";
import * as adminModel from "../models/admin.model.ts";

/**
 * Admin console. Every function here is only reachable through the ADMIN role
 * guard; authority to edit a specific event still goes through canManageEvent,
 * which the admin role now always passes.
 */

function serializeAdminClub(
  row: Awaited<ReturnType<typeof adminModel.listClubsByStatus>>[number],
) {
  const { _count, members, ...club } = row;
  return {
    ...club,
    memberCount: _count.members,
    members: members.map((m) => ({
      userId: m.user.id,
      name: m.user.name,
      email: m.user.email,
      studentId: m.user.studentProfile?.studentId ?? null,
      position: m.position,
    })),
  };
}

export async function listClubs(status: "PENDING" | "APPROVED" | "REJECTED") {
  const rows = await adminModel.listClubsByStatus(status);
  return rows.map(serializeAdminClub);
}

export async function getClub(id: number) {
  const row = await adminModel.findAdminClubById(id);
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "Club not found");
  }
  return serializeAdminClub(row);
}

export async function updateClub(
  id: number,
  data: { status?: "APPROVED" | "REJECTED"; logoUrl?: string | null },
) {
  try {
    const row = await adminModel.updateClub(id, data);
    return serializeAdminClub(row);
  } catch {
    throw new ApiError(404, "NOT_FOUND", "Club not found");
  }
}

export async function assignClubMember(
  clubId: number,
  email: string,
  position: "OWNER" | "OFFICER" | "MEMBER",
) {
  const club = await adminModel.findClub(clubId);
  if (!club) {
    throw new ApiError(404, "NOT_FOUND", "Club not found");
  }
  if (club.status !== "APPROVED") {
    throw new ApiError(422, "CLUB_NOT_APPROVED", "Club must be approved before assigning members");
  }

  const user = await adminModel.findUserByEmail(email);
  if (!user) {
    throw new ApiError(404, "USER_NOT_FOUND", "No account uses this email");
  }
  if (user.role !== "STUDENT") {
    throw new ApiError(422, "STUDENT_ONLY", "Only student accounts can be assigned to a club");
  }

  const saved = await adminModel.upsertActiveClubMember(clubId, user.id, position);
  return {
    userId: saved.user.id,
    name: saved.user.name,
    email: saved.user.email,
    studentId: saved.user.studentProfile?.studentId ?? null,
    position: saved.position,
  };
}

export async function removeClubMember(clubId: number, userId: number) {
  const club = await adminModel.findClub(clubId);
  if (!club) {
    throw new ApiError(404, "NOT_FOUND", "Club not found");
  }

  const result = await adminModel.removeActiveClubMember(clubId, userId);
  if (result.count === 0) {
    throw new ApiError(404, "NOT_FOUND", "Member is not active in this club");
  }
}

export function listDepartments() {
  return adminModel.listDepartments();
}

/** `logoUrl: null` clears the logo. A missing department is a 404. */
export async function setDepartmentLogo(id: number, logoUrl: string | null) {
  try {
    return await adminModel.setDepartmentLogo(id, logoUrl);
  } catch {
    throw new ApiError(404, "NOT_FOUND", "Department not found");
  }
}

/**
 * Assigning a department staff row is what grants organizer rights, so the
 * account is promoted to STAFF at the same time (a student role never passes
 * the department check).
 */
export async function assignStaff(departmentId: number, email: string) {
  const department = await adminModel.findDepartment(departmentId);
  if (!department) {
    throw new ApiError(404, "NOT_FOUND", "Department not found");
  }

  const user = await adminModel.findUserByEmail(email);
  if (!user) {
    throw new ApiError(404, "NOT_FOUND", "No account uses this email");
  }

  try {
    await adminModel.addDepartmentStaff(departmentId, user.id);
  } catch {
    throw new ApiError(409, "ALREADY_ASSIGNED", "This account already manages the department");
  }

  if (user.role === "STUDENT") {
    await adminModel.promoteToStaff(user.id);
  }

  return { userId: user.id, role: user.role === "STUDENT" ? "STAFF" : user.role };
}

export async function removeStaff(departmentId: number, userId: number) {
  const { count } = await adminModel.removeDepartmentStaff(departmentId, userId);
  if (count === 0) {
    throw new ApiError(404, "NOT_FOUND", "This account does not manage the department");
  }
}

export async function listEvents(query: {
  status?: "DRAFT" | "PUBLISHED" | "ONGOING" | "ENDED" | "CANCELLED";
  search?: string;
  page: number;
  limit: number;
}) {
  const [rows, total] = await adminModel.listAllEvents({
    status: query.status,
    search: query.search,
    skip: (query.page - 1) * query.limit,
    take: query.limit,
  });

  return {
    data: rows.map((row) => ({
      id: row.id,
      name: row.name,
      status: row.status,
      startTime: row.startTime,
      endTime: row.endTime,
      location: row.location,
      capacity: row.capacity,
      organizer: {
        type: row.organizer.type,
        name:
          row.organizer.club?.name ??
          row.organizer.department?.name ??
          row.organizer.user?.name ??
          "",
      },
      registeredCount: row._count.registrations,
    })),
    total,
  };
}

export async function listUsers(query: {
  search?: string;
  role?: "STUDENT" | "STAFF" | "ADMIN";
  page: number;
  limit: number;
}) {
  const [rows, total] = await adminModel.listUsers({
    search: query.search,
    role: query.role,
    skip: (query.page - 1) * query.limit,
    take: query.limit,
  });

  return { data: rows, total };
}

export async function createAccount(input: {
  name: string;
  email: string;
  password: string;
  role: "STUDENT" | "STAFF" | "ADMIN";
  studentId?: string;
  className?: string;
}) {
  const passwordHash = await bcrypt.hash(input.password, BCRYPT_COST);

  try {
    return await adminModel.createUserWithRole({
      name: input.name,
      email: input.email,
      passwordHash,
      role: input.role,
      studentId: input.studentId,
      className: input.className,
    });
  } catch (error) {
    const target = (error as { meta?: { target?: string[] } }).meta?.target ?? [];
    if (target.includes("email")) {
      throw new ApiError(409, "EMAIL_TAKEN", "Email already exists");
    }
    if (target.includes("student_id")) {
      throw new ApiError(409, "STUDENT_ID_TAKEN", "Student ID already exists");
    }
    throw error;
  }
}

export async function setUserRole(
  id: number,
  role: "STUDENT" | "STAFF" | "ADMIN",
  actorId: number,
) {
  if (id === actorId) {
    throw new ApiError(422, "VALIDATION_ERROR", "You cannot change your own role");
  }

  try {
    return await adminModel.updateUserRole(id, role);
  } catch {
    throw new ApiError(404, "NOT_FOUND", "User not found");
  }
}

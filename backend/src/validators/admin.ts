import { z } from "zod";
import { paginationQuerySchema } from "./pagination.ts";

const id = z.coerce.number().int().positive();

export const adminClubQuerySchema = z
  .object({ status: z.enum(["PENDING", "APPROVED", "REJECTED"]).default("PENDING") })
  .strict();

export const adminClubParamsSchema = z.object({ id }).strict();

export const adminClubUpdateSchema = z
  .object({
    status: z.enum(["APPROVED", "REJECTED"]).optional(),
    logoUrl: z
      .string()
      .trim()
      .max(500)
      .refine((value) => value === "" || value.startsWith("https://"), "Logo must be an https URL")
      .transform((value) => (value === "" ? null : value))
      .nullable()
      .optional(),
  })
  .strict()
  .refine((value) => value.status !== undefined || value.logoUrl !== undefined, {
    message: "At least one field is required",
  });

export const adminClubMemberBodySchema = z
  .object({
    email: z.string().trim().toLowerCase().email().max(191),
    position: z.enum(["OWNER", "OFFICER", "MEMBER"]).default("OFFICER"),
  })
  .strict();

export const adminClubMemberParamsSchema = z.object({ id, userId: id }).strict();

export const adminDepartmentParamsSchema = z.object({ id }).strict();

export const adminStaffBodySchema = z
  .object({ email: z.string().trim().toLowerCase().email().max(191) })
  .strict();

export const adminDepartmentStaffParamsSchema = z.object({ id, userId: id }).strict();

export const adminEventQuerySchema = paginationQuerySchema
  .extend({
    search: z.string().trim().min(1).max(191).optional(),
    status: z.enum(["DRAFT", "PUBLISHED", "ONGOING", "ENDED", "CANCELLED"]).optional(),
  })
  .strict();

export const adminUserQuerySchema = paginationQuerySchema
  .extend({
    search: z.string().trim().min(1).max(191).optional(),
    role: z.enum(["STUDENT", "STAFF", "ADMIN"]).optional(),
  })
  .strict();

export const adminUserParamsSchema = z.object({ id }).strict();

export const adminUserRoleSchema = z
  .object({ role: z.enum(["STUDENT", "STAFF", "ADMIN"]) })
  .strict();

export const adminCreateUserSchema = z
  .object({
    name: z.string().trim().min(1).max(191),
    email: z.string().trim().toLowerCase().email().max(191),
    password: z.string().min(8).max(72),
    role: z.enum(["STUDENT", "STAFF", "ADMIN"]),
    studentId: z
      .string()
      .trim()
      .regex(/^\d{8}$/, "studentId must be exactly 8 digits")
      .optional(),
    className: z.string().trim().max(50).optional(),
  })
  .strict();

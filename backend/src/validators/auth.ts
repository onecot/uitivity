import { z } from "zod";

const emailSchema = z.string().trim().toLowerCase().email().max(191);
const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .refine(
    (password) => Buffer.byteLength(password, "utf8") <= 72,
    "Password must be at most 72 UTF-8 bytes",
  );

const studentIdSchema = z
  .string()
  .trim()
  .regex(/^\d{8}$/, "Student ID must be exactly 8 digits");

const phoneSchema = z.string().trim().regex(/^\d{10}$/, "Phone must be exactly 10 digits");

export const registerSchema = z
  .object({
    name: z.string().trim().min(1, "Name is required").max(191),
    email: emailSchema,
    password: passwordSchema,
    phone: phoneSchema.optional(),
    studentId: studentIdSchema,
  })
  .strict();

const loginPasswordSchema = z
  .string()
  .min(1, "Password is required")
  .refine(
    (password) => Buffer.byteLength(password, "utf8") <= 72,
    "Password must be at most 72 UTF-8 bytes",
  );

export const loginSchema = z
  .object({
    email: emailSchema,
    password: loginPasswordSchema,
  })
  .strict();

// An empty phone means "no phone number", so it is stored as NULL.
const profilePhoneSchema = z
  .string()
  .trim()
  .refine((value) => value === "" || /^\d{10}$/.test(value), "Phone must be exactly 10 digits")
  .transform((value) => (value === "" ? null : value))
  .nullable();

const profileAvatarSchema = z
  .string()
  .trim()
  .max(500)
  .refine(
    (value) => value === "" || value.startsWith("https://"),
    "Avatar must be an https URL",
  )
  .transform((value) => (value === "" ? null : value))
  .nullable();

export const profileUpdateSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Name must be at least 2 characters")
      .max(120, "Name must be at most 120 characters")
      .optional(),
    phone: profilePhoneSchema.optional(),
    avatarUrl: profileAvatarSchema.optional(),
  })
  .strict();

export const changePasswordSchema = z
  .object({
    currentPassword: loginPasswordSchema,
    newPassword: passwordSchema,
  })
  .strict();

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

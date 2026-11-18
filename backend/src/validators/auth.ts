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

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

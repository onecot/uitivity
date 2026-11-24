import { z } from "zod";

export const tagIdParamsSchema = z.object({ tagId: z.coerce.number().int().positive() }).strict();

export const followUnitParamsSchema = z
  .object({ type: z.enum(["club", "department"]), id: z.coerce.number().int().positive() })
  .strict();

export const adminTagParamsSchema = z.object({ id: z.coerce.number().int().positive() }).strict();

export const adminTagCreateSchema = z
  .object({
    name: z.string().trim().min(1).max(60),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9-]{2,60}$/, "slug must be lowercase letters, digits or dashes"),
    sortOrder: z.number().int().min(0).max(999).optional(),
  })
  .strict();

export const adminTagUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(60).optional(),
    sortOrder: z.number().int().min(0).max(999).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: "At least one field is required" });

export const notificationSettingsSchema = z
  .object({
    reminderHoursBefore: z.number().int().min(1).max(72).optional(),
    reminderRepeats: z.number().int().min(0).max(3).optional(),
    notifyNewEvents: z.boolean().optional(),
    notifyChanges: z.boolean().optional(),
  })
  .strict();

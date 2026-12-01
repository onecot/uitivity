import { z } from "zod";

export const checkInBodySchema = z
  .object({
    qrToken: z
      .string()
      .trim()
      .min(1, "QR token is required")
      .max(255, "QR token is too long"),
    eventId: z.number().int().positive().optional(),
  })
  .strict();

export type CheckInInput = z.infer<typeof checkInBodySchema>;

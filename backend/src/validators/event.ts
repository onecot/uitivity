import { z } from "zod";
import { paginationQuerySchema } from "./pagination.ts";

const isoDateSchema = z
  .string()
  .datetime({ offset: true })
  .transform((value) => new Date(value));

const eventFields = {
  name: z.string().trim().min(1, "Name is required").max(191),
  description: z.string().trim().max(10_000).nullable().optional(),
  coverUrl: z.string().trim().url("Cover URL must be valid").max(500).nullable().optional(),
  speaker: z.string().trim().max(191).nullable().optional(),
  startTime: isoDateSchema,
  // Null when the announcement does not say when the event ends.
  endTime: isoDateSchema.nullable().optional(),
  location: z.string().trim().min(1, "Location is required").max(191),
  trainingPoints: z.number().int().min(0, "Training points cannot be negative"),
  // Null or omitted means "no seat limit"; no waitlist is used in that case.
  capacity: z.number().int().positive("Capacity must be positive").nullable().optional(),
  registrationDeadline: isoDateSchema,
  // Curated topics, at most three.
  tagIds: z.array(z.number().int().positive()).max(3).optional(),
  // Optional: defaults to PUBLIC in the database; CLUB_MEMBERS restricts to active club members.
  visibility: z.enum(["PUBLIC", "CLUB_MEMBERS"]).optional(),
};

function validateDateOrder(
  value: {
    startTime?: Date;
    endTime?: Date | null;
    registrationDeadline?: Date;
  },
  context: z.RefinementCtx,
): void {
  if (value.startTime && value.endTime && value.endTime <= value.startTime) {
    context.addIssue({
      code: "custom",
      path: ["endTime"],
      message: "End time must be after start time",
    });
  }
  if (
    value.registrationDeadline &&
    value.startTime &&
    value.registrationDeadline > value.startTime
  ) {
    context.addIssue({
      code: "custom",
      path: ["registrationDeadline"],
      message: "Registration deadline cannot be after the start time",
    });
  }
}

export const eventCreateSchema = z
  .object({
    organizer: z
      .object({
        type: z.enum(["CLUB", "DEPARTMENT"]),
        id: z.number().int().positive(),
      })
      .strict(),
    ...eventFields,
  })
  .strict()
  .superRefine(validateDateOrder);

export const eventUpdateSchema = z
  .object(eventFields)
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field is required",
  })
  .superRefine(validateDateOrder);

export const eventIdParamsSchema = z.object({ id: z.coerce.number().int().positive() }).strict();

export const listEventsQuerySchema = paginationQuerySchema
  .extend({
    search: z.string().trim().min(1).max(191).optional(),
    // "all" keeps the historical behaviour of GET /events.
    timeframe: z.enum(["upcoming", "past", "all"]).default("all"),
    sort: z.enum(["asc", "desc"]).optional(),
    tag: z.string().trim().min(1).max(60).optional(),
  })
  .strict();

export type EventCreateInput = z.infer<typeof eventCreateSchema>;
export type EventUpdateInput = z.infer<typeof eventUpdateSchema>;
export type EventIdParams = z.infer<typeof eventIdParamsSchema>;
export type ListEventsQuery = z.infer<typeof listEventsQuerySchema>;

export const eventRescheduleSchema = z
  .object({
    startTime: isoDateSchema,
    endTime: isoDateSchema.nullable().optional(),
    location: z.string().trim().min(1).max(191).optional(),
  })
  .strict();

export type EventRescheduleInput = z.infer<typeof eventRescheduleSchema>;

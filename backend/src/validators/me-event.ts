import { z } from "zod";
import { paginationQuerySchema } from "./pagination.ts";

export const eventStatusSchema = z.enum([
  "DRAFT",
  "PUBLISHED",
  "ONGOING",
  "ENDED",
  "CANCELLED",
]);

export const listMyEventsQuerySchema = paginationQuerySchema
  .extend({ status: eventStatusSchema.optional() })
  .strict();

export type ListMyEventsQuery = z.infer<typeof listMyEventsQuerySchema>;

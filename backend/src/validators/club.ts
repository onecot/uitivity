import { z } from "zod";
import { paginationQuerySchema } from "./pagination.ts";

const positiveIntFromParam = z.coerce.number().int().positive();

export const clubIdParamsSchema = z.object({ id: positiveIntFromParam }).strict();

export const membershipParamsSchema = z
  .object({ id: positiveIntFromParam, userId: positiveIntFromParam })
  .strict();

/**
 * `search` matches a club name with `contains`; MySQL's utf8mb4_unicode_ci
 * collation makes that case-insensitive. An empty string is rejected rather
 * than treated as "no filter", so a typo cannot silently return everything.
 */
export const listClubsQuerySchema = paginationQuerySchema
  .extend({
    search: z.string().trim().min(1).max(191).optional(),
  })
  .strict();

export const listMembersQuerySchema = paginationQuerySchema
  .extend({
    status: z.enum(["PENDING", "ACTIVE", "LEFT"]).default("ACTIVE"),
  })
  .strict();

/**
 * Only decision verbs are accepted. `SET_POSITION` is deliberately absent:
 * changing a position is out of scope for this slice.
 */
export const memberDecisionSchema = z
  .object({ action: z.enum(["APPROVE", "REJECT"]) })
  .strict();

export type ClubIdParams = z.infer<typeof clubIdParamsSchema>;
export type MembershipParams = z.infer<typeof membershipParamsSchema>;
export type ListClubsQuery = z.infer<typeof listClubsQuerySchema>;
export type ListMembersQuery = z.infer<typeof listMembersQuerySchema>;
export type MemberDecisionInput = z.infer<typeof memberDecisionSchema>;

import { Router } from "express";
import { z } from "zod";
import {
  decideClubMember,
  getClub,
  joinClub,
  leaveClub,
  listClubMembers,
  listClubs,
  updateClubLogo,
} from "../controllers/club.controller.ts";
import { authenticate, optionalAuthenticate, requireRole } from "../middlewares/auth.ts";
import { validate } from "../middlewares/validate.ts";
import {
  clubIdParamsSchema,
  listClubsQuerySchema,
  listMembersQuerySchema,
  memberDecisionSchema,
  membershipParamsSchema,
} from "../validators/club.ts";

export const clubRouter = Router();

/**
 * Logo body for `PATCH /clubs/:id`. It lives beside the route because this
 * slice owns only the route file; move it to `validators/club.ts` next time
 * that file is opened.
 */
const clubLogoSchema = z
  .object({
    logoUrl: z
      .string()
      .trim()
      .max(500)
      .refine(
        (value) => value === "" || value.startsWith("https://"),
        "Logo must be an https URL",
      )
      .transform((value) => (value === "" ? null : value))
      .nullable(),
  })
  .strict();

// Public reads. `optionalAuthenticate` only decorates the response with `viewer`.
clubRouter.get("/", validate({ query: listClubsQuerySchema }), listClubs);
clubRouter.get("/:id", optionalAuthenticate, validate({ params: clubIdParamsSchema }), getClub);

// Student-only join request.
clubRouter.post(
  "/:id/join",
  authenticate,
  requireRole("STUDENT"),
  validate({ params: clubIdParamsSchema }),
  joinClub,
);

// Club-level management: identity is checked here, the per-club position is
// checked in the controller against `club_members` (a JWT role cannot express it).
clubRouter.patch(
  "/:id",
  authenticate,
  validate({ params: clubIdParamsSchema, body: clubLogoSchema }),
  updateClubLogo,
);

// The roster itself is public for ACTIVE members; managers also see PENDING.
clubRouter.get(
  "/:id/members",
  optionalAuthenticate,
  validate({ params: clubIdParamsSchema, query: listMembersQuerySchema }),
  listClubMembers,
);
clubRouter.patch(
  "/:id/members/:userId",
  authenticate,
  validate({ params: membershipParamsSchema, body: memberDecisionSchema }),
  decideClubMember,
);
clubRouter.delete(
  "/:id/membership",
  authenticate,
  validate({ params: clubIdParamsSchema }),
  leaveClub,
);

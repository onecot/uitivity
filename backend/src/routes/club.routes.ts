import { Router } from "express";
import {
  decideClubMember,
  getClub,
  joinClub,
  leaveClub,
  listClubMembers,
  listClubs,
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

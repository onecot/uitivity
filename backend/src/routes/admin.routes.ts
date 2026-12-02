import { Router } from "express";
import { z } from "zod";
import {
  assignClubMemberHandler,
  assignStaffHandler,
  createUserHandler,
  getClubHandler,
  listClubsHandler,
  listDepartmentsHandler,
  listEventsHandler,
  listUsersHandler,
  removeClubMemberHandler,
  removeStaffHandler,
  setDepartmentLogoHandler,
  setUserRoleHandler,
  updateClubHandler,
} from "../controllers/admin.controller.ts";
import {
  adminCreateTagHandler,
  adminDeleteTagHandler,
  adminUpdateTagHandler,
} from "../controllers/topic.controller.ts";
import { authenticate, requireRole } from "../middlewares/auth.ts";
import { validate } from "../middlewares/validate.ts";
import {
  adminClubMemberBodySchema,
  adminClubMemberParamsSchema,
  adminClubParamsSchema,
  adminClubQuerySchema,
  adminClubUpdateSchema,
  adminCreateUserSchema,
  adminDepartmentParamsSchema,
  adminDepartmentStaffParamsSchema,
  adminEventQuerySchema,
  adminStaffBodySchema,
  adminUserParamsSchema,
  adminUserQuerySchema,
  adminUserRoleSchema,
} from "../validators/admin.ts";
import {
  adminTagCreateSchema,
  adminTagParamsSchema,
  adminTagUpdateSchema,
} from "../validators/topic.ts";

/** Admin console. Every route requires an ADMIN token. */
export const adminRouter = Router();

adminRouter.use(authenticate, requireRole("ADMIN"));

adminRouter.get("/clubs", validate({ query: adminClubQuerySchema }), listClubsHandler);
adminRouter.get("/clubs/:id", validate({ params: adminClubParamsSchema }), getClubHandler);
adminRouter.patch(
  "/clubs/:id",
  validate({ params: adminClubParamsSchema, body: adminClubUpdateSchema }),
  updateClubHandler,
);
adminRouter.post(
  "/clubs/:id/members",
  validate({ params: adminClubParamsSchema, body: adminClubMemberBodySchema }),
  assignClubMemberHandler,
);
adminRouter.delete(
  "/clubs/:id/members/:userId",
  validate({ params: adminClubMemberParamsSchema }),
  removeClubMemberHandler,
);

adminRouter.get("/departments", listDepartmentsHandler);
// Logo body lives here for the same reason as `clubLogoSchema`; move it to
// `validators/admin.ts` next time that file is opened.
const adminDepartmentLogoSchema = z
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
adminRouter.patch(
  "/departments/:id",
  validate({ params: adminDepartmentParamsSchema, body: adminDepartmentLogoSchema }),
  setDepartmentLogoHandler,
);
adminRouter.post(
  "/departments/:id/staff",
  validate({ params: adminDepartmentParamsSchema, body: adminStaffBodySchema }),
  assignStaffHandler,
);
adminRouter.delete(
  "/departments/:id/staff/:userId",
  validate({ params: adminDepartmentStaffParamsSchema }),
  removeStaffHandler,
);

adminRouter.get("/events", validate({ query: adminEventQuerySchema }), listEventsHandler);

adminRouter.get("/users", validate({ query: adminUserQuerySchema }), listUsersHandler);
adminRouter.post("/users", validate({ body: adminCreateUserSchema }), createUserHandler);
adminRouter.patch(
  "/users/:id",
  validate({ params: adminUserParamsSchema, body: adminUserRoleSchema }),
  setUserRoleHandler,
);

adminRouter.post("/tags", validate({ body: adminTagCreateSchema }), adminCreateTagHandler);
adminRouter.patch(
  "/tags/:id",
  validate({ params: adminTagParamsSchema, body: adminTagUpdateSchema }),
  adminUpdateTagHandler,
);
adminRouter.delete("/tags/:id", validate({ params: adminTagParamsSchema }), adminDeleteTagHandler);

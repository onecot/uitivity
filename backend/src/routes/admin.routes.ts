import { Router } from "express";
import {
  assignStaffHandler,
  createUserHandler,
  listClubsHandler,
  listDepartmentsHandler,
  listEventsHandler,
  listUsersHandler,
  removeStaffHandler,
  setClubStatusHandler,
  setUserRoleHandler,
} from "../controllers/admin.controller.ts";
import {
  adminCreateTagHandler,
  adminDeleteTagHandler,
  adminUpdateTagHandler,
} from "../controllers/topic.controller.ts";
import { authenticate, requireRole } from "../middlewares/auth.ts";
import { validate } from "../middlewares/validate.ts";
import {
  adminClubParamsSchema,
  adminClubQuerySchema,
  adminClubStatusSchema,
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
adminRouter.patch(
  "/clubs/:id",
  validate({ params: adminClubParamsSchema, body: adminClubStatusSchema }),
  setClubStatusHandler,
);

adminRouter.get("/departments", listDepartmentsHandler);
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

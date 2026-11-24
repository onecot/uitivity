import { Router } from "express";
import {
  listClubsHandler,
  listDepartmentsHandler,
  listTagsHandler,
} from "../controllers/topic.controller.ts";

/** Public lists the follow screen needs. */
export const tagRouter = Router();
tagRouter.get("/", listTagsHandler);

export const departmentRouter = Router();
departmentRouter.get("/", listDepartmentsHandler);

export const followClubRouter = Router();
followClubRouter.get("/", listClubsHandler);

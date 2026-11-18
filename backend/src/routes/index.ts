import { Router } from "express";
import { authRouter } from "./auth.routes.ts";
import { healthRouter } from "./health.routes.ts";

/**
 * Every API module gets its own router file and is mounted here.
 *
 * TODO(slice-clubs): apiRouter.use("/clubs", clubRouter);
 * TODO(slice-events): apiRouter.use("/events", eventRouter);
 * TODO(slice-registrations): apiRouter.use("/registrations", registrationRouter);
 * TODO(slice-tickets): apiRouter.use("/tickets", ticketRouter);
 */
export const apiRouter = Router();

apiRouter.use("/health", healthRouter);
apiRouter.use("/auth", authRouter);

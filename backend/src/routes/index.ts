import { Router } from "express";
import { authRouter } from "./auth.routes.ts";
import { clubRouter } from "./club.routes.ts";
import { eventRouter } from "./event.routes.ts";
import { healthRouter } from "./health.routes.ts";
import { meRouter } from "./me.routes.ts";

/**
 * Every API module gets its own router file and is mounted here.
 *
 * TODO(slice-registrations): apiRouter.use("/registrations", registrationRouter);
 * TODO(slice-tickets): apiRouter.use("/tickets", ticketRouter);
 */
export const apiRouter = Router();

apiRouter.use("/health", healthRouter);
apiRouter.use("/auth", authRouter);
apiRouter.use("/clubs", clubRouter);
apiRouter.use("/events", eventRouter);
apiRouter.use("/me", meRouter);

import { Router } from "express";
import { adminRouter } from "./admin.routes.ts";
import { authRouter } from "./auth.routes.ts";
import { checkinRouter } from "./checkin.routes.ts";
import { clubRouter } from "./club.routes.ts";
import { eventRouter } from "./event.routes.ts";
import { healthRouter } from "./health.routes.ts";
import { meRouter } from "./me.routes.ts";
import { realtimeRouter } from "./realtime.routes.ts";
import { registrationRouter } from "./registration.routes.ts";
import { departmentRouter, tagRouter } from "./topic.routes.ts";
import { uploadRouter } from "./upload.routes.ts";

/**
 * Every API module gets its own router file and is mounted here.
 */
export const apiRouter = Router();

apiRouter.use("/health", healthRouter);
apiRouter.use("/auth", authRouter);
apiRouter.use("/clubs", clubRouter);
apiRouter.use("/events", eventRouter);
apiRouter.use("/registrations", registrationRouter);
apiRouter.use("/check-in", checkinRouter);
apiRouter.use("/realtime", realtimeRouter);
apiRouter.use("/me", meRouter);
apiRouter.use("/admin", adminRouter);
apiRouter.use("/tags", tagRouter);
apiRouter.use("/departments", departmentRouter);
apiRouter.use("/uploads", uploadRouter);

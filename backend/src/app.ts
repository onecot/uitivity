import express, { type Express } from "express";
import swaggerUi from "swagger-ui-express";
import { openApiSpec } from "./config/swagger.ts";
import { corsMiddleware } from "./middlewares/cors.ts";
import { errorHandler, notFoundHandler } from "./middlewares/error-handler.ts";
import { apiRouter } from "./routes/index.ts";

export const API_PREFIX = "/api/v1";
export const DOCS_PATH = "/api/docs";

/**
 * Builds the Express app without listening, so tests can drive it with
 * supertest and `server.ts` can own the process lifecycle.
 */
export function createApp(): Express {
  const app = express();

  app.disable("x-powered-by");
  app.use(corsMiddleware);
  app.use(express.json({ limit: "1mb" }));

  app.use(DOCS_PATH, swaggerUi.serve, swaggerUi.setup(openApiSpec));
  app.use(API_PREFIX, apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

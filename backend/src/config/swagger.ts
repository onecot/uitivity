/**
 * Hand-written OpenAPI document. No business endpoints yet: only the health
 * check and the shared response shapes. Grows with each slice.
 *
 * Served at /api/docs by swagger-ui-express.
 */
export const openApiSpec: Record<string, unknown> = {
  openapi: "3.0.3",
  info: {
    title: "UITivity API",
    version: "0.1.0",
    description: "Club and event platform for the University of Information Technology (UIT).",
  },
  servers: [{ url: "/api/v1", description: "Current server" }],
  tags: [{ name: "Health", description: "Service status" }],
  paths: {
    "/health": {
      get: {
        tags: ["Health"],
        summary: "Process liveness and database connectivity",
        operationId: "getHealth",
        responses: {
          "200": {
            description: "Service is running",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["data"],
                  properties: {
                    data: {
                      type: "object",
                      required: ["ok", "db", "uptimeSeconds", "timestamp"],
                      properties: {
                        ok: { type: "boolean", example: true },
                        db: { type: "string", enum: ["up", "down"], example: "up" },
                        uptimeSeconds: { type: "integer", example: 42 },
                        timestamp: { type: "string", format: "date-time" },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  },
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
    },
    schemas: {
      ErrorResponse: {
        type: "object",
        required: ["error"],
        properties: {
          error: {
            type: "object",
            required: ["code", "message"],
            properties: {
              code: { type: "string", example: "VALIDATION_ERROR" },
              message: { type: "string" },
              details: { type: "array", items: { type: "object" } },
            },
          },
        },
      },
    },
  },
};

/**
 * Hand-written OpenAPI document. It grows with each slice and is served at
 * /api/docs by swagger-ui-express.
 */
export const openApiSpec: Record<string, unknown> = {
  openapi: "3.0.3",
  info: {
    title: "UITivity API",
    version: "0.2.0",
    description: "Club and event platform for the University of Information Technology (UIT).",
  },
  servers: [{ url: "/api/v1", description: "Current server" }],
  tags: [
    { name: "Health", description: "Service status" },
    { name: "Auth", description: "Student registration, login, and current session" },
  ],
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
    "/auth/register": {
      post: {
        tags: ["Auth"],
        summary: "Register a student and start a session",
        description:
          "Creates a STUDENT user and its student profile in one transaction, then returns a one-day access token. No refresh token is issued.",
        operationId: "register",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/RegisterRequest" },
              example: {
                name: "Nguyen Van A",
                email: "a@uit.edu.vn",
                password: "secret123",
                phone: "0901234567",
                studentId: "22520001",
              },
            },
          },
        },
        responses: {
          "201": {
            description: "Student and profile created",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/AuthResponse" },
                example: {
                  data: {
                    user: {
                      id: 1,
                      name: "Nguyen Van A",
                      email: "a@uit.edu.vn",
                      phone: "0901234567",
                      role: "STUDENT",
                      createdAt: "2026-11-17T08:00:00.000Z",
                      studentProfile: {
                        studentId: "22520001",
                        className: null,
                        department: null,
                      },
                    },
                    accessToken: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
                  },
                },
              },
            },
          },
          "400": { $ref: "#/components/responses/ValidationError" },
          "409": {
            description: "Email or student ID already exists",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
                examples: {
                  emailTaken: {
                    summary: "Duplicate email",
                    value: {
                      error: {
                        code: "EMAIL_TAKEN",
                        message: "Email is already registered",
                      },
                    },
                  },
                  studentIdTaken: {
                    summary: "Duplicate student ID",
                    value: {
                      error: {
                        code: "STUDENT_ID_TAKEN",
                        message: "Student ID is already registered",
                      },
                    },
                  },
                },
              },
            },
          },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
    },
    "/auth/login": {
      post: {
        tags: ["Auth"],
        summary: "Log in with email and password",
        description:
          "Unknown emails and wrong passwords deliberately return the same 401 response. The access token lasts one day.",
        operationId: "login",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/LoginRequest" },
              example: { email: "a@uit.edu.vn", password: "secret123" },
            },
          },
        },
        responses: {
          "200": {
            description: "Authenticated session",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/AuthResponse" },
                example: {
                  data: {
                    user: {
                      id: 1,
                      name: "Nguyen Van A",
                      email: "a@uit.edu.vn",
                      phone: "0901234567",
                      role: "STUDENT",
                      createdAt: "2026-11-17T08:00:00.000Z",
                      studentProfile: {
                        studentId: "22520001",
                        className: "KTMT2022",
                        department: { id: 1, name: "Khoa Khoa học Máy tính" },
                      },
                    },
                    accessToken: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
                  },
                },
              },
            },
          },
          "400": { $ref: "#/components/responses/ValidationError" },
          "401": {
            description: "Email or password is incorrect",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
                example: {
                  error: {
                    code: "INVALID_CREDENTIALS",
                    message: "Invalid email or password",
                  },
                },
              },
            },
          },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
    },
    "/auth/me": {
      get: {
        tags: ["Auth"],
        summary: "Get the current user and student profile",
        description: "Requires a valid Bearer access token. No new token is issued.",
        operationId: "getCurrentUser",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": {
            description: "Current safe user projection",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/UserResponse" },
                example: {
                  data: {
                    id: 1,
                    name: "Nguyen Van A",
                    email: "a@uit.edu.vn",
                    phone: "0901234567",
                    role: "STUDENT",
                    createdAt: "2026-11-17T08:00:00.000Z",
                    studentProfile: {
                      studentId: "22520001",
                      className: "KTMT2022",
                      department: { id: 1, name: "Khoa Khoa học Máy tính" },
                    },
                  },
                },
              },
            },
          },
          "401": {
            description: "Missing, malformed, invalid, or expired access token",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
                examples: {
                  missingOrInvalid: {
                    summary: "Missing or invalid token",
                    value: {
                      error: {
                        code: "UNAUTHENTICATED",
                        message: "Authentication is required",
                      },
                    },
                  },
                  expired: {
                    summary: "Expired token",
                    value: {
                      error: {
                        code: "TOKEN_EXPIRED",
                        message: "Access token has expired",
                      },
                    },
                  },
                },
              },
            },
          },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
    },
  },
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
    },
    responses: {
      ValidationError: {
        description: "Request payload is invalid",
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/ErrorResponse" },
            example: {
              error: {
                code: "VALIDATION_ERROR",
                message: "Request payload is invalid",
                details: [{ path: "studentId", message: "Student ID must be exactly 8 digits" }],
              },
            },
          },
        },
      },
      InternalError: {
        description: "Unexpected server error",
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/ErrorResponse" },
            example: {
              error: { code: "INTERNAL_ERROR", message: "Unexpected server error" },
            },
          },
        },
      },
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
      RegisterRequest: {
        type: "object",
        additionalProperties: false,
        required: ["name", "email", "password", "studentId"],
        properties: {
          name: { type: "string", minLength: 1, maxLength: 191 },
          email: { type: "string", format: "email", maxLength: 191 },
          password: {
            type: "string",
            minLength: 8,
            description: "At most 72 UTF-8 bytes because of bcrypt.",
          },
          phone: { type: "string", pattern: "^\\d{10}$", nullable: true },
          studentId: {
            type: "string",
            pattern: "^\\d{8}$",
            description: "Exactly eight digits; surrounding whitespace is trimmed.",
          },
        },
      },
      LoginRequest: {
        type: "object",
        additionalProperties: false,
        required: ["email", "password"],
        properties: {
          email: { type: "string", format: "email", maxLength: 191 },
          password: { type: "string", minLength: 1 },
        },
      },
      StudentProfile: {
        type: "object",
        required: ["studentId", "className", "department"],
        properties: {
          studentId: { type: "string", pattern: "^\\d{8}$", example: "22520001" },
          className: { type: "string", nullable: true, example: "KTMT2022" },
          department: {
            nullable: true,
            type: "object",
            required: ["id", "name"],
            properties: {
              id: { type: "integer", example: 1 },
              name: { type: "string", example: "Khoa Khoa học Máy tính" },
            },
          },
        },
      },
      User: {
        type: "object",
        required: ["id", "name", "email", "phone", "role", "createdAt", "studentProfile"],
        properties: {
          id: { type: "integer", example: 1 },
          name: { type: "string", example: "Nguyen Van A" },
          email: { type: "string", format: "email", example: "a@uit.edu.vn" },
          phone: { type: "string", nullable: true, example: "0901234567" },
          role: { type: "string", enum: ["STUDENT", "STAFF", "ADMIN"] },
          createdAt: { type: "string", format: "date-time" },
          studentProfile: {
            allOf: [{ $ref: "#/components/schemas/StudentProfile" }],
            nullable: true,
          },
        },
      },
      AuthResponse: {
        type: "object",
        required: ["data"],
        properties: {
          data: {
            type: "object",
            required: ["user", "accessToken"],
            properties: {
              user: { $ref: "#/components/schemas/User" },
              accessToken: {
                type: "string",
                description: "HS256 JWT containing id, role, iat, and exp; valid for one day.",
              },
            },
          },
        },
      },
      UserResponse: {
        type: "object",
        required: ["data"],
        properties: {
          data: { $ref: "#/components/schemas/User" },
        },
      },
    },
  },
};

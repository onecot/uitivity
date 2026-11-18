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
    { name: "Clubs", description: "Club discovery, join requests, and member management" },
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
    "/clubs": {
      get: {
        tags: ["Clubs"],
        summary: "List approved clubs with search and pagination",
        description:
          "Only APPROVED clubs are public. `search` matches a club name case-insensitively. `meta` follows the shared pagination contract.",
        operationId: "listClubs",
        parameters: [
          { name: "search", in: "query", schema: { type: "string", maxLength: 191 } },
          { name: "page", in: "query", schema: { type: "integer", minimum: 1, default: 1 } },
          {
            name: "limit",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 100, default: 20 },
          },
        ],
        responses: {
          "200": {
            description: "Approved clubs",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["data", "meta"],
                  properties: {
                    data: {
                      type: "array",
                      items: { $ref: "#/components/schemas/Club" },
                    },
                    meta: { $ref: "#/components/schemas/PaginationMeta" },
                  },
                },
              },
            },
          },
          "400": { $ref: "#/components/responses/ValidationError" },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
    },
    "/clubs/{id}": {
      get: {
        tags: ["Clubs"],
        summary: "Get one club with the caller's viewer permissions",
        description:
          "An unapproved club returns 404 unless the caller is an active member or an admin. `viewer` is null for anonymous callers.",
        operationId: "getClub",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "200": {
            description: "Club detail",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["data"],
                  properties: { data: { $ref: "#/components/schemas/ClubDetail" } },
                },
              },
            },
          },
          "400": { $ref: "#/components/responses/ValidationError" },
          "404": { $ref: "#/components/responses/NotFound" },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
    },
    "/clubs/{id}/join": {
      post: {
        tags: ["Clubs"],
        summary: "Request to join a club",
        description:
          "STUDENT only. A previous LEFT membership is reset to PENDING in place because (club_id, user_id) is unique.",
        operationId: "joinClub",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "201": {
            description: "Join request created or reset to pending",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["data"],
                  properties: {
                    data: {
                      type: "object",
                      required: ["id", "status", "position"],
                      properties: {
                        id: { type: "integer", example: 12 },
                        status: { type: "string", enum: ["PENDING"], example: "PENDING" },
                        position: { type: "string", enum: ["MEMBER"], example: "MEMBER" },
                      },
                    },
                  },
                },
              },
            },
          },
          "400": { $ref: "#/components/responses/ValidationError" },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "403": { $ref: "#/components/responses/Forbidden" },
          "404": { $ref: "#/components/responses/NotFound" },
          "409": {
            description: "A pending or active membership already exists",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
                example: {
                  error: {
                    code: "ALREADY_MEMBER",
                    message: "You already have a pending or active membership",
                  },
                },
              },
            },
          },
          "422": {
            description: "The club is not approved",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
                example: {
                  error: {
                    code: "CLUB_NOT_APPROVED",
                    message: "This club is not open for membership yet",
                  },
                },
              },
            },
          },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
    },
    "/clubs/{id}/members": {
      get: {
        tags: ["Clubs"],
        summary: "List a club's members by status",
        description:
          "Only an ACTIVE officer or owner of this club may call it. Email and phone are deliberately omitted.",
        operationId: "listClubMembers",
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "integer" } },
          {
            name: "status",
            in: "query",
            schema: { type: "string", enum: ["PENDING", "ACTIVE", "LEFT"], default: "ACTIVE" },
          },
          { name: "page", in: "query", schema: { type: "integer", minimum: 1, default: 1 } },
          {
            name: "limit",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 100, default: 20 },
          },
        ],
        responses: {
          "200": {
            description: "Paginated member list",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["data", "meta"],
                  properties: {
                    data: {
                      type: "array",
                      items: { $ref: "#/components/schemas/ClubMember" },
                    },
                    meta: { $ref: "#/components/schemas/PaginationMeta" },
                  },
                },
              },
            },
          },
          "400": { $ref: "#/components/responses/ValidationError" },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "403": { $ref: "#/components/responses/Forbidden" },
          "404": { $ref: "#/components/responses/NotFound" },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
    },
    "/clubs/{id}/members/{userId}": {
      patch: {
        tags: ["Clubs"],
        summary: "Approve or reject a join request",
        description:
          "APPROVE sets ACTIVE and joinedAt; REJECT sets LEFT and leftAt. The update is conditional on status still being PENDING, so two officers cannot both decide.",
        operationId: "decideClubMember",
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "integer" } },
          { name: "userId", in: "path", required: true, schema: { type: "integer" } },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                additionalProperties: false,
                required: ["action"],
                properties: {
                  action: { type: "string", enum: ["APPROVE", "REJECT"] },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Membership after the decision",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["data"],
                  properties: {
                    data: {
                      type: "object",
                      required: ["userId", "status", "position", "joinedAt", "leftAt"],
                      properties: {
                        userId: { type: "integer", example: 5 },
                        status: { type: "string", enum: ["ACTIVE", "LEFT"] },
                        position: { type: "string", enum: ["MEMBER", "OFFICER", "OWNER"] },
                        joinedAt: { type: "string", format: "date-time", nullable: true },
                        leftAt: { type: "string", format: "date-time", nullable: true },
                      },
                    },
                  },
                },
              },
            },
          },
          "400": { $ref: "#/components/responses/ValidationError" },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "403": { $ref: "#/components/responses/Forbidden" },
          "404": { $ref: "#/components/responses/NotFound" },
          "409": {
            description: "The membership is no longer pending",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
                example: {
                  error: {
                    code: "NOT_PENDING",
                    message: "This membership is not pending approval",
                  },
                },
              },
            },
          },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
    },
    "/me/clubs": {
      get: {
        tags: ["Clubs"],
        summary: "List the caller's pending and active club memberships",
        description: "LEFT memberships are excluded; this is the 'my clubs' menu.",
        operationId: "getMyClubs",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": {
            description: "Current memberships",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["data"],
                  properties: {
                    data: {
                      type: "array",
                      items: { $ref: "#/components/schemas/MyClubMembership" },
                    },
                  },
                },
              },
            },
          },
          "401": { $ref: "#/components/responses/Unauthenticated" },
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
      NotFound: {
        description: "The requested resource does not exist or is not visible to the caller",
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/ErrorResponse" },
            example: {
              error: { code: "NOT_FOUND", message: "Club not found" },
            },
          },
        },
      },
      Forbidden: {
        description: "Authenticated but not allowed to perform this action",
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/ErrorResponse" },
            example: {
              error: {
                code: "FORBIDDEN",
                message: "Only an active officer or owner of this club can perform this action",
              },
            },
          },
        },
      },
      Unauthenticated: {
        description: "Missing, malformed, invalid, or expired access token",
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/ErrorResponse" },
            example: {
              error: { code: "UNAUTHENTICATED", message: "Authentication is required" },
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
      PaginationMeta: {
        type: "object",
        required: ["page", "limit", "total", "totalPages"],
        properties: {
          page: { type: "integer", example: 1 },
          limit: { type: "integer", example: 20 },
          total: { type: "integer", example: 6 },
          totalPages: { type: "integer", example: 1 },
        },
      },
      Viewer: {
        type: "object",
        nullable: true,
        required: ["canManage", "myMembership"],
        properties: {
          canManage: {
            type: "boolean",
            description: "True only for an ACTIVE officer or owner of this club.",
          },
          myMembership: {
            nullable: true,
            type: "object",
            required: ["id", "status", "position"],
            properties: {
              id: { type: "integer", example: 12 },
              status: { type: "string", enum: ["PENDING", "ACTIVE", "LEFT"] },
              position: { type: "string", enum: ["MEMBER", "OFFICER", "OWNER"] },
            },
          },
        },
      },
      Club: {
        type: "object",
        required: ["id", "name", "description", "logoUrl", "status", "memberCount"],
        properties: {
          id: { type: "integer", example: 1 },
          name: { type: "string", example: "CLB Lap trinh UIT" },
          description: { type: "string", nullable: true },
          logoUrl: { type: "string", nullable: true },
          status: { type: "string", enum: ["PENDING", "APPROVED", "REJECTED"] },
          memberCount: {
            type: "integer",
            description: "Active members only; pending and left rows are excluded.",
            example: 13,
          },
        },
      },
      ClubDetail: {
        allOf: [
          { $ref: "#/components/schemas/Club" },
          {
            type: "object",
            required: ["createdAt", "viewer"],
            properties: {
              createdAt: { type: "string", format: "date-time" },
              viewer: { $ref: "#/components/schemas/Viewer" },
            },
          },
        ],
      },
      ClubMember: {
        type: "object",
        required: ["userId", "name", "studentId", "className", "status", "position", "joinedAt"],
        properties: {
          userId: { type: "integer", example: 5 },
          name: { type: "string", example: "Nguyen Van A" },
          studentId: { type: "string", nullable: true, example: "22520001" },
          className: { type: "string", nullable: true, example: "KTMT2022" },
          status: { type: "string", enum: ["PENDING", "ACTIVE", "LEFT"] },
          position: { type: "string", enum: ["MEMBER", "OFFICER", "OWNER"] },
          joinedAt: { type: "string", format: "date-time", nullable: true },
        },
      },
      MyClubMembership: {
        type: "object",
        required: ["id", "status", "position", "joinedAt", "club"],
        properties: {
          id: { type: "integer", example: 12 },
          status: { type: "string", enum: ["PENDING", "ACTIVE"] },
          position: { type: "string", enum: ["MEMBER", "OFFICER", "OWNER"] },
          joinedAt: { type: "string", format: "date-time", nullable: true },
          club: {
            type: "object",
            required: ["id", "name", "logoUrl", "status"],
            properties: {
              id: { type: "integer", example: 1 },
              name: { type: "string", example: "CLB Lap trinh UIT" },
              logoUrl: { type: "string", nullable: true },
              status: { type: "string", enum: ["PENDING", "APPROVED", "REJECTED"] },
            },
          },
        },
      },
    },
  },
};

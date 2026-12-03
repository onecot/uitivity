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
    { name: "Events", description: "Organizer event management and public event discovery" },
    {
      name: "Registrations",
      description: "Student registration, waitlist, QR tickets, and cancellation",
    },
    {
      name: "Check-in",
      description: "Organizer ticket scanning at the door",
    },
    {
      name: "Training points",
      description: "Per-semester training point totals and history",
    },
    {
      name: "Topics",
      description: "Curated seminar topics and per-user follows (topics, clubs, departments)",
    },
    {
      name: "Notifications",
      description: "Derived in-app notification feed and reminder settings",
    },
  ],
  paths: {
    "/admin/clubs": {
      get: {
        tags: ["Admin"],
        summary: "List clubs by status",
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: "status",
            in: "query",
            schema: { type: "string", enum: ["PENDING", "APPROVED", "REJECTED"], default: "PENDING" },
          },
        ],
        responses: {
          "200": { description: "Clubs with memberCount" },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "403": { $ref: "#/components/responses/Forbidden" },
        },
      },
    },
    "/admin/clubs/{id}": {
      get: {
        tags: ["Admin"],
        summary: "Get one club with its active members",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "200": { description: "Club detail" },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "403": { $ref: "#/components/responses/Forbidden" },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
      patch: {
        tags: ["Admin"],
        summary: "Approve/reject a club or update its logo",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                additionalProperties: false,
                minProperties: 1,
                properties: {
                  status: { type: "string", enum: ["APPROVED", "REJECTED"] },
                  logoUrl: { type: "string", nullable: true },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "Updated club" },
          "400": { $ref: "#/components/responses/ValidationError" },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "403": { $ref: "#/components/responses/Forbidden" },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },
    "/admin/clubs/{id}/members": {
      post: {
        tags: ["Admin"],
        summary: "Assign or update a student's club position (OWNER / OFFICER / MEMBER)",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                additionalProperties: false,
                required: ["email"],
                properties: {
                  email: { type: "string", format: "email" },
                  position: { type: "string", enum: ["OWNER", "OFFICER", "MEMBER"] },
                },
              },
            },
          },
        },
        responses: {
          "201": { description: "Assigned club member" },
          "400": { $ref: "#/components/responses/ValidationError" },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "403": { $ref: "#/components/responses/Forbidden" },
          "404": { $ref: "#/components/responses/NotFound" },
          "422": { description: "Club not approved or user is not a STUDENT" },
        },
      },
    },
    "/admin/clubs/{id}/members/{userId}": {
      delete: {
        tags: ["Admin"],
        summary: "Remove an active member from a club",
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "integer" } },
          { name: "userId", in: "path", required: true, schema: { type: "integer" } },
        ],
        responses: {
          "204": { description: "Removed" },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "403": { $ref: "#/components/responses/Forbidden" },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },
    "/admin/departments": {
      get: {
        tags: ["Admin"],
        summary: "List departments with their staff",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": { description: "Departments" },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "403": { $ref: "#/components/responses/Forbidden" },
        },
      },
    },
    "/admin/departments/{id}": {
      patch: {
        tags: ["Admin"],
        summary: "Set or clear a department logo",
        description:
          "ADMIN only. `logoUrl: null` (or an empty string) clears the logo. The URL comes from `POST /uploads?purpose=logos` and must start with `https://`.",
        operationId: "setDepartmentLogo",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                additionalProperties: false,
                required: ["logoUrl"],
                properties: {
                  logoUrl: {
                    type: "string",
                    nullable: true,
                    maxLength: 500,
                    example: "https://example.public.blob.vercel-storage.com/logos/2026/abc.png",
                  },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Updated department logo",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["data"],
                  properties: {
                    data: {
                      type: "object",
                      required: ["id", "logoUrl"],
                      properties: {
                        id: { type: "integer", example: 1 },
                        logoUrl: {
                          type: "string",
                          nullable: true,
                          example:
                            "https://example.public.blob.vercel-storage.com/logos/2026/abc.png",
                        },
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
        },
      },
    },
    "/admin/departments/{id}/staff": {
      post: {
        tags: ["Admin"],
        summary: "Give an account department authority",
        description:
          "Creates the department_staff row and promotes a STUDENT account to STAFF, because the department check requires that role.",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                additionalProperties: false,
                required: ["email"],
                properties: { email: { type: "string", format: "email" } },
              },
            },
          },
        },
        responses: {
          "201": { description: "Assignment created" },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "403": { $ref: "#/components/responses/Forbidden" },
          "404": { $ref: "#/components/responses/NotFound" },
          "409": { description: "ALREADY_ASSIGNED" },
        },
      },
    },
    "/admin/departments/{id}/staff/{userId}": {
      delete: {
        tags: ["Admin"],
        summary: "Remove department authority",
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "integer" } },
          { name: "userId", in: "path", required: true, schema: { type: "integer" } },
        ],
        responses: {
          "204": { description: "Removed" },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "403": { $ref: "#/components/responses/Forbidden" },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },
    "/admin/events": {
      get: {
        tags: ["Admin"],
        summary: "List every event",
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "search", in: "query", schema: { type: "string", maxLength: 191 } },
          {
            name: "status",
            in: "query",
            schema: {
              type: "string",
              enum: ["DRAFT", "PUBLISHED", "ONGOING", "ENDED", "CANCELLED"],
            },
          },
          { name: "page", in: "query", schema: { type: "integer", minimum: 1, default: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100, default: 20 } },
        ],
        responses: {
          "200": { description: "Events of every organizer" },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "403": { $ref: "#/components/responses/Forbidden" },
        },
      },
    },
    "/admin/users": {
      get: {
        tags: ["Admin"],
        summary: "List accounts",
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "search", in: "query", schema: { type: "string", maxLength: 191 } },
          { name: "role", in: "query", schema: { type: "string", enum: ["STUDENT", "STAFF", "ADMIN"] } },
          { name: "page", in: "query", schema: { type: "integer", minimum: 1, default: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100, default: 20 } },
        ],
        responses: {
          "200": { description: "Public user shape (never a password hash)" },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "403": { $ref: "#/components/responses/Forbidden" },
        },
      },
      post: {
        tags: ["Admin"],
        summary: "Create an account",
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                additionalProperties: false,
                required: ["name", "email", "password", "role"],
                properties: {
                  name: { type: "string", maxLength: 191 },
                  email: { type: "string", format: "email" },
                  password: { type: "string", minLength: 8, maxLength: 72 },
                  role: { type: "string", enum: ["STUDENT", "STAFF", "ADMIN"] },
                  studentId: { type: "string", pattern: "^\\d{8}$" },
                  className: { type: "string", maxLength: 50 },
                },
              },
            },
          },
        },
        responses: {
          "201": { description: "Account created" },
          "400": { $ref: "#/components/responses/ValidationError" },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "403": { $ref: "#/components/responses/Forbidden" },
          "409": { description: "EMAIL_TAKEN or STUDENT_ID_TAKEN" },
        },
      },
    },
    "/admin/users/{id}": {
      patch: {
        tags: ["Admin"],
        summary: "Change a role",
        description: "An admin cannot change its own role.",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                additionalProperties: false,
                required: ["role"],
                properties: { role: { type: "string", enum: ["STUDENT", "STAFF", "ADMIN"] } },
              },
            },
          },
        },
        responses: {
          "200": { description: "Updated user" },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "403": { $ref: "#/components/responses/Forbidden" },
          "404": { $ref: "#/components/responses/NotFound" },
          "422": { $ref: "#/components/responses/EventConfigurationError" },
        },
      },
    },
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
                studentId: "25521234",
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
                        studentId: "25521234",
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
                        studentId: "25521234",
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
                      studentId: "25521234",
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
          {
            name: "timeframe",
            in: "query",
            schema: { type: "string", enum: ["upcoming", "past", "all"], default: "all" },
            description:
              "upcoming = not finished yet, past = already finished (newest first), all = the historical behaviour. A finished event stays visible whatever its status (ENDED or PUBLISHED).",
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
      patch: {
        tags: ["Clubs"],
        summary: "Set or clear a club logo",
        description:
          "An ADMIN passes everywhere; anyone else must be an ACTIVE owner or officer of that club. `logoUrl: null` (or an empty string) clears the logo. The URL comes from `POST /uploads?purpose=logos` and must start with `https://`.",
        operationId: "updateClubLogo",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                additionalProperties: false,
                required: ["logoUrl"],
                properties: {
                  logoUrl: {
                    type: "string",
                    nullable: true,
                    maxLength: 500,
                    example: "https://example.public.blob.vercel-storage.com/logos/2026/abc.png",
                  },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Updated club logo",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["data"],
                  properties: {
                    data: {
                      type: "object",
                      required: ["id", "logoUrl"],
                      properties: {
                        id: { type: "integer", example: 3 },
                        logoUrl: {
                          type: "string",
                          nullable: true,
                          example:
                            "https://example.public.blob.vercel-storage.com/logos/2026/abc.png",
                        },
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
        summary: "List a club's members",
        description:
          "Public for the ACTIVE roster. Anonymous and non-manager callers only get ACTIVE members and never receive student IDs or class names; asking for another status returns 403. An ACTIVE officer or owner of this club may request any status and also receives studentId and className. Email and phone are always omitted.",
        operationId: "listClubMembers",
        security: [{}, { bearerAuth: [] }],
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
          "403": { $ref: "#/components/responses/Forbidden" },
          "404": { $ref: "#/components/responses/NotFound" },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
    },
    "/clubs/{id}/membership": {
      delete: {
        tags: ["Clubs"],
        summary: "Leave a club",
        description:
          "The caller leaves their own membership. Only an ACTIVE membership can be left; a pending application returns 409 NOT_ACTIVE_MEMBER. Rejoining later resets the same row, because (club_id, user_id) is unique.",
        operationId: "leaveClub",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "200": {
            description: "Membership after leaving",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["data"],
                  properties: {
                    data: {
                      type: "object",
                      required: ["status", "leftAt"],
                      properties: {
                        status: { type: "string", enum: ["LEFT"], example: "LEFT" },
                        leftAt: { type: "string", format: "date-time" },
                      },
                    },
                  },
                },
              },
            },
          },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "404": { $ref: "#/components/responses/NotFound" },
          "409": {
            description: "The membership is not ACTIVE",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
                example: {
                  error: {
                    code: "NOT_ACTIVE_MEMBER",
                    message: "Only an active membership can be left",
                  },
                },
              },
            },
          },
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
    "/events": {
      get: {
        tags: ["Events"],
        summary: "List public events",
        description:
          "Returns PUBLISHED, ONGOING and ENDED events. Time is the single source of truth: upcoming = not finished, past = finished (by end time, newest first), all = both (by start time, newest first). DRAFT and CANCELLED events are never listed publicly.",
        operationId: "listEvents",
        parameters: [
          { name: "search", in: "query", schema: { type: "string", maxLength: 191 } },
          {
            name: "tag",
            in: "query",
            schema: { type: "string", example: "ai-data" },
            description: "Topic slug. An unknown slug returns an empty list.",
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
            description: "Public events",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["data", "meta"],
                  properties: {
                    data: { type: "array", items: { $ref: "#/components/schemas/Event" } },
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
      post: {
        tags: ["Events"],
        summary: "Create a DRAFT event for a club or department",
        description:
          "Allowed for an ACTIVE club OWNER/OFFICER, a STAFF with a matching department_staff row, or an ADMIN (full authority). An organizer row must already exist.",
        operationId: "createEvent",
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/EventCreateRequest" },
              example: {
                organizer: { type: "CLUB", id: 1 },
                name: "Workshop Git",
                description: "Beginner workshop",
                speaker: "Nguyen Van B",
                startTime: "2026-12-01T01:00:00.000Z",
                endTime: "2026-12-01T04:00:00.000Z",
                location: "UIT Hall",
                trainingPoints: 5,
                capacity: 100,
                registrationDeadline: "2026-11-29T17:00:00.000Z",
              },
            },
          },
        },
        responses: {
          "201": {
            description: "DRAFT event created",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/EventResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/ValidationError" },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "403": { $ref: "#/components/responses/Forbidden" },
          "422": { $ref: "#/components/responses/EventConfigurationError" },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
    },
    "/uploads": {
      post: {
        tags: ["Uploads"],
        summary: "Upload an image",
        description:
          "Raw image body (image/jpeg, image/png or image/webp, max 4 MB). Requires a signed-in account. Returns the public URL to save on the event cover, club logo or avatar.",
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: "purpose",
            in: "query",
            schema: { type: "string", enum: ["covers", "avatars", "logos"], default: "covers" },
          },
          {
            name: "filename",
            in: "query",
            schema: { type: "string" },
            description: "Original file name, sanitised into the pathname.",
          },
        ],
        requestBody: {
          required: true,
          content: {
            "image/jpeg": { schema: { type: "string", format: "binary" } },
            "image/png": { schema: { type: "string", format: "binary" } },
            "image/webp": { schema: { type: "string", format: "binary" } },
          },
        },
        responses: {
          201: {
            description: "Uploaded",
            content: {
              "application/json": {
                example: {
                  data: {
                    url: "https://example.public.blob.vercel-storage.com/covers/2026/abc-photo.png",
                    pathname: "covers/2026/abc-photo.png",
                    contentType: "image/png",
                    size: 204800,
                  },
                },
              },
            },
          },
          400: { description: "UPLOAD_INVALID_TYPE or UPLOAD_EMPTY" },
          401: { description: "UNAUTHENTICATED" },
          413: { description: "UPLOAD_TOO_LARGE" },
          503: { description: "UPLOAD_NOT_CONFIGURED when the Blob token is missing" },
        },
      },
    },
    "/events/{id}/report": {
      get: {
        tags: ["Events"],
        summary: "Registration and attendance summary",
        description: "Organizer manager or admin only. Counts exclude cancelled registrations from the seat total.",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          200: {
            description: "Report",
            content: {
              "application/json": {
                example: {
                  data: {
                    eventId: 137,
                    eventName: "Software Development beyond technology",
                    capacity: 40,
                    registered: 40,
                    waitlisted: 8,
                    cancelled: 2,
                    checkedIn: 12,
                    attendanceRate: 30,
                    pointsAwarded: 60,
                  },
                },
              },
            },
          },
          403: { description: "FORBIDDEN" },
          404: { description: "NOT_FOUND" },
        },
      },
    },
    "/events/{id}/registrations.csv": {
      get: {
        tags: ["Events"],
        summary: "Registrations as CSV",
        description: "Organizer manager or admin only. UTF-8 with BOM so Excel keeps Vietnamese diacritics.",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          200: {
            description: "CSV file",
            content: { "text/csv": { schema: { type: "string" } } },
          },
          403: { description: "FORBIDDEN" },
          404: { description: "NOT_FOUND" },
        },
      },
    },
    "/auth/profile": {
      patch: {
        tags: ["Auth"],
        summary: "Update own profile",
        description: "Name and phone only; email, student ID and role cannot change here.",
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  name: { type: "string", minLength: 2, maxLength: 120 },
                  phone: { type: "string", nullable: true, example: "0901234567" },
                  avatarUrl: {
                    type: "string",
                    nullable: true,
                    example: "https://example.public.blob.vercel-storage.com/avatars/2026/abc.png",
                  },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: "Updated",
            content: { "application/json": { schema: { type: "object", properties: { data: { $ref: "#/components/schemas/User" } } } } },
          },
          400: { $ref: "#/components/responses/ValidationError" },
          401: { description: "UNAUTHENTICATED" },
        },
      },
    },
    "/auth/password": {
      post: {
        tags: ["Auth"],
        summary: "Change own password",
        description: "Requires the current password; the new one must be at least 8 characters.",
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["currentPassword", "newPassword"],
                properties: {
                  currentPassword: { type: "string", format: "password" },
                  newPassword: { type: "string", format: "password", minLength: 8 },
                },
              },
            },
          },
        },
        responses: {
          204: { description: "Password changed" },
          400: { $ref: "#/components/responses/ValidationError" },
          401: { description: "INVALID_CREDENTIALS" },
        },
      },
    },
    "/events/{id}": {
      get: {
        tags: ["Events"],
        summary: "Get one event with the caller's viewer permission",
        description:
          "Public for PUBLISHED, ONGOING, and ENDED events. DRAFT and CANCELLED events return 404 unless the caller manages the organizer. A valid Bearer token is optional and adds viewer.",
        operationId: "getEvent",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "200": {
            description: "Event detail",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["data", "viewer"],
                  properties: {
                    data: { $ref: "#/components/schemas/Event" },
                    viewer: { $ref: "#/components/schemas/EventViewer" },
                  },
                },
              },
            },
          },
          "400": { $ref: "#/components/responses/ValidationError" },
          "404": { $ref: "#/components/responses/NotFound" },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
      patch: {
        tags: ["Events"],
        summary: "Edit a DRAFT event",
        description:
          "Only the organizer manager may edit, and only while the event is DRAFT.",
        operationId: "updateEvent",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/EventUpdateRequest" },
              example: { name: "Workshop Git advanced", capacity: 120 },
            },
          },
        },
        responses: {
          "200": {
            description: "Updated DRAFT event",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/EventResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/ValidationError" },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "403": { $ref: "#/components/responses/Forbidden" },
          "404": { $ref: "#/components/responses/NotFound" },
          "409": { $ref: "#/components/responses/EventStateConflict" },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
      delete: {
        tags: ["Events"],
        summary: "Permanently delete an event",
        description:
          "ADMIN may delete events in any status (cascading registrations and training point logs). Organizers may delete DRAFT or CANCELLED events.",
        operationId: "deleteEvent",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "204": { description: "Deleted" },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "403": { $ref: "#/components/responses/Forbidden" },
          "404": { $ref: "#/components/responses/NotFound" },
          "409": { $ref: "#/components/responses/EventStateConflict" },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
    },
    "/events/{id}/publish": {
      post: {
        tags: ["Events"],
        summary: "Publish a DRAFT event",
        description:
          "DRAFT → PUBLISHED. Start time and registration deadline must still be in the future.",
        operationId: "publishEvent",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "200": {
            description: "Published event",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/EventResponse" },
              },
            },
          },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "403": { $ref: "#/components/responses/Forbidden" },
          "404": { $ref: "#/components/responses/NotFound" },
          "409": { $ref: "#/components/responses/EventStateConflict" },
          "422": { $ref: "#/components/responses/EventConfigurationError" },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
    },
    "/events/{id}/cancel": {
      post: {
        tags: ["Events"],
        summary: "Cancel a PUBLISHED or ONGOING event",
        description:
          "PUBLISHED/ONGOING → CANCELLED. Other source states return 409.",
        operationId: "cancelEvent",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "200": {
            description: "Cancelled event",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/EventResponse" },
              },
            },
          },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "403": { $ref: "#/components/responses/Forbidden" },
          "404": { $ref: "#/components/responses/NotFound" },
          "409": { $ref: "#/components/responses/EventStateConflict" },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
    },
    "/events/{id}/managers": {
      get: {
        tags: ["Events"],
        summary: "List the co-managers of an event",
        description:
          "The unit manager, an admin, or a co-manager may read the list. Co-managers manage the event like the unit manager.",
        operationId: "listEventManagers",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "200": {
            description: "Co-managers, oldest first",
            content: {
              "application/json": {
                example: {
                  data: [{ id: 12, name: "Nguyễn Minh Anh", email: "minhanh@uit.edu.vn" }],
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
      post: {
        tags: ["Events"],
        summary: "Add a co-manager by email",
        description:
          "Unit manager or admin only, so authority never spreads by itself. The account must already exist; duplicates return 409.",
        operationId: "addEventManager",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["email"],
                properties: {
                  email: {
                    type: "string",
                    format: "email",
                    example: "minhanh@uit.edu.vn",
                  },
                },
              },
              example: { email: "minhanh@uit.edu.vn" },
            },
          },
        },
        responses: {
          "201": {
            description: "Co-manager added",
            content: {
              "application/json": {
                example: {
                  data: { id: 12, name: "Nguyễn Minh Anh", email: "minhanh@uit.edu.vn" },
                },
              },
            },
          },
          "400": { $ref: "#/components/responses/ValidationError" },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "403": { $ref: "#/components/responses/Forbidden" },
          "404": { description: "NOT_FOUND for the event, USER_NOT_FOUND for the email" },
          "409": { description: "ALREADY_MANAGER" },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
    },
    "/events/{id}/managers/{userId}": {
      delete: {
        tags: ["Events"],
        summary: "Remove a co-manager",
        description: "Unit manager or admin only. The unit manager itself is not a co-manager row.",
        operationId: "removeEventManager",
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "integer" } },
          { name: "userId", in: "path", required: true, schema: { type: "integer" } },
        ],
        responses: {
          "204": { description: "Co-manager removed" },
          "400": { $ref: "#/components/responses/ValidationError" },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "403": { $ref: "#/components/responses/Forbidden" },
          "404": { $ref: "#/components/responses/NotFound" },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
    },
    "/events/{id}/announcements": {
      get: {
        tags: ["Events"],
        summary: "List an event's announcements",
        description:
          "Public. Returns the 20 newest announcements of the event, newest first. A missing event returns 404.",
        operationId: "listEventAnnouncements",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "200": {
            description: "Announcements, newest first",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["data"],
                  properties: {
                    data: {
                      type: "array",
                      maxItems: 20,
                      items: { $ref: "#/components/schemas/EventAnnouncement" },
                    },
                  },
                },
                example: {
                  data: [
                    {
                      id: 7,
                      message: "Phòng học đổi sang B3.102.",
                      createdAt: "2026-11-25T03:00:00.000Z",
                      author: { id: 12, name: "Nguyễn Minh Anh" },
                    },
                  ],
                },
              },
            },
          },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
      post: {
        tags: ["Events"],
        summary: "Announce something to an event's registrants",
        description:
          "Only the organizer manager (ACTIVE club OWNER/OFFICER, matching department STAFF, or ADMIN) may post. The message is 1–500 characters after trimming.",
        operationId: "createEventAnnouncement",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                additionalProperties: false,
                required: ["message"],
                properties: {
                  message: { type: "string", minLength: 1, maxLength: 500 },
                },
              },
              example: { message: "Phòng học đổi sang B3.102." },
            },
          },
        },
        responses: {
          "201": {
            description: "Announcement created",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["data"],
                  properties: { data: { $ref: "#/components/schemas/EventAnnouncement" } },
                },
              },
            },
          },
          "400": { $ref: "#/components/responses/ValidationError" },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "403": { $ref: "#/components/responses/Forbidden" },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },
    "/events/{id}/registrations": {
      post: {
        tags: ["Registrations"],
        summary: "Register for a PUBLISHED event",
        description:
          "Students with a student profile only. The event row is locked for the transaction, seat holders are counted, and the caller becomes REGISTERED or WAITLISTED. Re-registering after cancellation reuses the cancelled row with a fresh QR token. No request body is required.",
        operationId: "registerForEvent",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "201": {
            description: "Ticket created, or the cancelled row reused",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/RegistrationTicketResponse" },
                examples: {
                  registered: {
                    summary: "Seat available",
                    value: {
                      data: {
                        id: 88,
                        status: "REGISTERED",
                        qrToken:
                          "0000000000000000000000000000000000000000000000000000000000000000",
                        waitlistPosition: null,
                      },
                    },
                  },
                  waitlisted: {
                    summary: "Event full",
                    value: {
                      data: { id: 89, status: "WAITLISTED", qrToken: null, waitlistPosition: 5 },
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
          "409": { $ref: "#/components/responses/RegistrationConflict" },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
    },
    "/me/registrations": {
      get: {
        tags: ["Registrations"],
        summary: "List the caller's tickets and waitlist entries",
        description:
          "Returns only the authenticated caller's rows, newest event first by start time, with the embedded event status so a client can tell whether a ticket belongs to a cancelled event. qrToken is null unless the row is REGISTERED; waitlistPosition is set only while WAITLISTED.",
        operationId: "listMyRegistrations",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": {
            description: "Own registrations",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/MyRegistrationsResponse" },
                example: {
                  data: [
                    {
                      id: 88,
                      status: "REGISTERED",
                      qrToken:
                        "0000000000000000000000000000000000000000000000000000000000000000",
                      checkedInAt: null,
                      createdAt: "2026-11-20T08:00:00.000Z",
                      waitlistPosition: null,
                      event: {
                        id: 10,
                        name: "Workshop Git",
                        status: "PUBLISHED",
                        startTime: "2026-12-01T01:00:00.000Z",
                        endTime: "2026-12-01T04:00:00.000Z",
                        location: "UIT Hall",
                        coverUrl: null,
                        trainingPoints: 5,
                        capacity: 100,
                        organizer: { type: "CLUB", id: 3, name: "CLB Lap trinh UIT" },
                      },
                    },
                  ],
                },
              },
            },
          },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
    },
    "/registrations/{id}": {
      delete: {
        tags: ["Registrations"],
        summary: "Cancel the caller's ticket",
        description:
          "The ticket owner only. Cancelling a REGISTERED ticket clears its QR token and promotes the oldest WAITLISTED row, ordered by (created_at, id), inside the same transaction. Cancelling a WAITLISTED ticket promotes nobody. Repeating the call on an already cancelled ticket returns 204 and changes nothing. A checked-in ticket returns 409 TICKET_ALREADY_CHECKED_IN.",
        operationId: "cancelRegistration",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "204": { description: "Ticket cancelled, waitlist promoted if a seat was freed" },
          "400": { $ref: "#/components/responses/ValidationError" },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "403": { $ref: "#/components/responses/Forbidden" },
          "404": { $ref: "#/components/responses/NotFound" },
          "409": { $ref: "#/components/responses/RegistrationConflict" },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
    },
    "/check-in": {
      post: {
        tags: ["Check-in"],
        summary: "Scan a ticket QR token",
        description:
          "Only a manager of the event's organizer may scan: an ACTIVE club OWNER/OFFICER or a STAFF whose department_staff row matches. ADMIN has full authority; there is no any-STAFF rule. Check-in and the training point award share one transaction: the ticket is marked checked in with a conditional write and one training_point_logs row is inserted. A second scan, including two scans at the same time, returns 409 and still leaves one log. No check-in time window is enforced; DRAFT and CANCELLED events are refused.",
        operationId: "checkIn",
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/CheckInRequest" },
              example: {
                qrToken:
                  "0000000000000000000000000000000000000000000000000000000000000000",
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Ticket checked in and points awarded",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CheckInResult" },
                example: {
                  data: {
                    registrationId: 88,
                    checkedInAt: "2026-12-01T02:05:00.000Z",
                    pointsAwarded: 5,
                    attendee: {
                      name: "Nguyen Van A",
                      studentId: "25521234",
                      className: "KTMT2022",
                    },
                    event: { id: 10, name: "Workshop Git" },
                  },
                },
              },
            },
          },
          "400": { $ref: "#/components/responses/ValidationError" },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "403": { $ref: "#/components/responses/Forbidden" },
          "404": { $ref: "#/components/responses/InvalidQrToken" },
          "409": { $ref: "#/components/responses/CheckInConflict" },
          "422": { $ref: "#/components/responses/StudentProfileMissing" },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
    },
    "/me/training-points": {
      get: {
        tags: ["Training points"],
        summary: "Read the caller's point total and history",
        description:
          "STUDENT with a student_profiles row only. Without `semester` the current semester in Asia/Ho_Chi_Minh is used. totalPoints is SUM(points) over the matching training_point_logs rows; no running total is stored. `semesters` always lists every semester the student has points in, newest first, independent of the filter. Logs are newest first.",
        operationId: "getMyTrainingPoints",
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: "semester",
            in: "query",
            required: false,
            schema: { type: "string", pattern: "^\\d{4}-[12]$", example: "2026-1" },
            description: "Academic semester, for example 2026-1. Defaults to the current one.",
          },
        ],
        responses: {
          "200": {
            description: "Points for the selected semester",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/TrainingPointsResult" },
                example: {
                  data: {
                    semester: "2026-1",
                    totalPoints: 12,
                    logs: [
                      {
                        id: 5,
                        points: 6,
                        semester: "2026-1",
                        createdAt: "2026-11-18T03:00:00.000Z",
                        event: {
                          id: 4,
                          name: "Ngay hoi CLB UIT",
                          startTime: "2026-11-17T01:00:00.000Z",
                          status: "ENDED",
                        },
                      },
                    ],
                    semesters: [
                      { semester: "2026-1", total: 12 },
                      { semester: "2025-2", total: 9 },
                    ],
                  },
                },
              },
            },
          },
          "400": { $ref: "#/components/responses/ValidationError" },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "403": { $ref: "#/components/responses/Forbidden" },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
    },
    "/me/events": {
      get: {
        tags: ["Events"],
        summary: "List the events the caller can manage",
        description:
          "Every event of every organizer the caller manages, in all statuses (DRAFT, PUBLISHED, ONGOING, ENDED, CANCELLED), newest start first. Authority is the same check as event management: an ACTIVE club OWNER/OFFICER or a STAFF whose department_staff row matches. ADMIN sees the whole list; a caller who manages no organizer gets an empty list instead of 403.",
        operationId: "listMyEvents",
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: "status",
            in: "query",
            required: false,
            schema: {
              type: "string",
              enum: ["DRAFT", "PUBLISHED", "ONGOING", "ENDED", "CANCELLED"],
            },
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
            description: "Managed events, including drafts",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/MyEventsResponse" },
                example: {
                  data: [
                    {
                      id: 6,
                      name: "Lớp học Python cơ bản",
                      description: null,
                      coverUrl: null,
                      speaker: null,
                      status: "DRAFT",
                      startTime: "2026-12-31T11:00:00.000Z",
                      endTime: "2026-12-31T13:00:00.000Z",
                      location: "Phòng B2.04",
                      trainingPoints: 2,
                      capacity: 40,
                      registrationDeadline: "2026-12-29T11:00:00.000Z",
                      createdAt: "2026-11-21T11:00:00.000Z",
                      organizer: { type: "CLUB", id: 1, name: "CLB Lập trình Web – WebDev Studios" },
                      registeredCount: 0,
                      waitlistCount: 0,
                      seatsLeft: 40,
                      isFull: false,
                      checkedInCount: 0,
                    },
                  ],
                  meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
                },
              },
            },
          },
          "400": { $ref: "#/components/responses/ValidationError" },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
    },
    "/me/organizers": {
      get: {
        tags: ["Events"],
        summary: "List the organizers the caller can create events for",
        description:
          "Configured organizers only: clubs where the caller is an ACTIVE OWNER/OFFICER, and departments where the caller is STAFF with a department_staff row. A unit without an organizers row is omitted. ADMIN and plain members get an empty list.",
        operationId: "listMyOrganizers",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": {
            description: "Organizers the caller manages",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/MyOrganizersResponse" },
                example: {
                  data: [
                    { type: "CLUB", id: 1, name: "CLB Lập trình Web – WebDev Studios" },
                    { type: "DEPARTMENT", id: 1, name: "Khoa Khoa học Máy tính" },
                  ],
                },
              },
            },
          },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
    },
    "/events/{id}/reschedule": {
      post: {
        tags: ["Events"],
        summary: "Move a published event",
        description:
          "Allowed for the event's manager or an ADMIN, only before the event starts. Registrations, tickets and seats are kept. The old and new schedule is written to event_changes, which the detail page banner and the notification feed read.",
        operationId: "rescheduleEvent",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                additionalProperties: false,
                required: ["startTime"],
                properties: {
                  startTime: { type: "string", format: "date-time" },
                  endTime: { type: "string", format: "date-time", nullable: true },
                  location: { type: "string", maxLength: 191 },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "Rescheduled event" },
          "400": { $ref: "#/components/responses/ValidationError" },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "403": { $ref: "#/components/responses/Forbidden" },
          "404": { $ref: "#/components/responses/NotFound" },
          "409": { $ref: "#/components/responses/EventStateConflict" },
          "422": { $ref: "#/components/responses/EventConfigurationError" },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
    },
    "/tags": {
      get: {
        tags: ["Topics"],
        summary: "List curated topics",
        description:
          "Public. eventCount only counts events that would appear on the public list (PUBLISHED, ONGOING, ENDED).",
        operationId: "listTags",
        responses: {
          "200": {
            description: "Topics with event counts",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    data: {
                      type: "array",
                      items: { $ref: "#/components/schemas/Tag" },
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
    "/departments": {
      get: {
        tags: ["Topics"],
        summary: "List departments",
        description: "Public list the follow screen needs.",
        operationId: "listDepartments",
        responses: {
          "200": { description: "Departments" },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
    },
    "/me/follows": {
      get: {
        tags: ["Topics"],
        summary: "List the caller's follows",
        operationId: "listMyFollows",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": {
            description: "Followed topics, clubs and departments",
            content: {
              "application/json": {
                example: {
                  data: {
                    tags: [{ id: 1, name: "AI & Dữ liệu", slug: "ai-data" }],
                    clubs: [{ id: 1, name: "CLB Lập trình Web – WebDev Studios" }],
                    departments: [{ id: 1, name: "Khoa Khoa học Máy tính" }],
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
    "/me/tags/{tagId}": {
      put: {
        tags: ["Topics"],
        summary: "Follow a topic (idempotent)",
        operationId: "followTag",
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "tagId", in: "path", required: true, schema: { type: "integer" } },
        ],
        responses: {
          "204": { description: "Following" },
          "400": { $ref: "#/components/responses/ValidationError" },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "404": { $ref: "#/components/responses/NotFound" },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
      delete: {
        tags: ["Topics"],
        summary: "Unfollow a topic (idempotent)",
        operationId: "unfollowTag",
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "tagId", in: "path", required: true, schema: { type: "integer" } },
        ],
        responses: {
          "204": { description: "Not following" },
          "400": { $ref: "#/components/responses/ValidationError" },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
    },
    "/me/units/{type}/{id}": {
      put: {
        tags: ["Topics"],
        summary: "Follow a club or a department (idempotent)",
        operationId: "followUnit",
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: "type",
            in: "path",
            required: true,
            schema: { type: "string", enum: ["club", "department"] },
          },
          { name: "id", in: "path", required: true, schema: { type: "integer" } },
        ],
        responses: {
          "204": { description: "Following" },
          "400": { $ref: "#/components/responses/ValidationError" },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "404": { description: "Unknown club or department" },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
      delete: {
        tags: ["Topics"],
        summary: "Unfollow a club or a department (idempotent)",
        operationId: "unfollowUnit",
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: "type",
            in: "path",
            required: true,
            schema: { type: "string", enum: ["club", "department"] },
          },
          { name: "id", in: "path", required: true, schema: { type: "integer" } },
        ],
        responses: {
          "204": { description: "Not following" },
          "400": { $ref: "#/components/responses/ValidationError" },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
    },
    "/me/notifications": {
      get: {
        tags: ["Notifications"],
        summary: "Derived notification feed",
        description:
          "Computed per request; nothing is fanned out and there is no job. newEvents = PUBLISHED/ONGOING events from a followed topic, club or department, created after notificationsSeenAt (14 days back on the first visit). changes = CANCELLED/RESCHEDULED rows since the same moment for events the caller registered for or follows. reminders = REGISTERED events inside the caller's lead window, repeated hourly per setting. unreadCount = newEvents + changes.",
        operationId: "getNotifications",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": { description: "Feed and the settings used to build it" },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
    },
    "/me/notifications/seen": {
      post: {
        tags: ["Notifications"],
        summary: "Mark the new-event and change feed as read",
        operationId: "markNotificationsSeen",
        security: [{ bearerAuth: [] }],
        responses: {
          "204": { description: "Seen timestamp updated" },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
    },
    "/me/settings/notifications": {
      get: {
        tags: ["Notifications"],
        summary: "Read the caller's reminder settings",
        operationId: "getNotificationSettings",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": {
            description: "Settings",
            content: {
              "application/json": {
                example: {
                  data: {
                    reminderHoursBefore: 24,
                    reminderRepeats: 0,
                    notifyNewEvents: true,
                    notifyChanges: true,
                    notificationsSeenAt: null,
                  },
                },
              },
            },
          },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
      patch: {
        tags: ["Notifications"],
        summary: "Change reminder settings",
        description:
          "reminderHoursBefore 1..72 (default 24), reminderRepeats 0..3 (default 0, one hour apart).",
        operationId: "updateNotificationSettings",
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                additionalProperties: false,
                properties: {
                  reminderHoursBefore: { type: "integer", minimum: 1, maximum: 72 },
                  reminderRepeats: { type: "integer", minimum: 0, maximum: 3 },
                  notifyNewEvents: { type: "boolean" },
                  notifyChanges: { type: "boolean" },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "Updated settings" },
          "400": { $ref: "#/components/responses/ValidationError" },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
    },
    "/admin/tags": {
      post: {
        tags: ["Admin"],
        summary: "Create a topic",
        operationId: "createTag",
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                additionalProperties: false,
                required: ["name", "slug"],
                properties: {
                  name: { type: "string", maxLength: 60 },
                  slug: { type: "string", pattern: "^[a-z0-9-]{2,60}$" },
                  sortOrder: { type: "integer", minimum: 0, maximum: 999 },
                },
              },
            },
          },
        },
        responses: {
          "201": { description: "Created topic" },
          "400": { $ref: "#/components/responses/ValidationError" },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "403": { $ref: "#/components/responses/Forbidden" },
          "409": { description: "TAG_TAKEN" },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
    },
    "/admin/tags/{id}": {
      patch: {
        tags: ["Admin"],
        summary: "Rename or reorder a topic",
        description: "The slug never changes, so saved filters keep working.",
        operationId: "updateTag",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                additionalProperties: false,
                properties: {
                  name: { type: "string", maxLength: 60 },
                  sortOrder: { type: "integer", minimum: 0, maximum: 999 },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "Updated topic" },
          "400": { $ref: "#/components/responses/ValidationError" },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "403": { $ref: "#/components/responses/Forbidden" },
          "404": { $ref: "#/components/responses/NotFound" },
          "500": { $ref: "#/components/responses/InternalError" },
        },
      },
      delete: {
        tags: ["Admin"],
        summary: "Delete an unused topic",
        description: "409 TAG_IN_USE while any event or follower still references it.",
        operationId: "deleteTag",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "204": { description: "Deleted" },
          "401": { $ref: "#/components/responses/Unauthenticated" },
          "403": { $ref: "#/components/responses/Forbidden" },
          "404": { $ref: "#/components/responses/NotFound" },
          "409": { description: "TAG_IN_USE" },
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
      EventStateConflict: {
        description: "The event is not in a state that allows this transition",
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/ErrorResponse" },
            example: {
              error: {
                code: "EVENT_STATE_CONFLICT",
                message: "Only DRAFT events can be published",
              },
            },
          },
        },
      },
      EventConfigurationError: {
        description: "Organizer or event schedule is not usable",
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/ErrorResponse" },
            examples: {
              organizerMissing: {
                summary: "No organizer row exists",
                value: {
                  error: {
                    code: "ORGANIZER_NOT_CONFIGURED",
                    message: "No organizer is configured for this group",
                  },
                },
              },
              organizerInvalid: {
                summary: "Organizer FK invariant is broken",
                value: {
                  error: {
                    code: "ORGANIZER_INVALID",
                    message: "Event organizer configuration is invalid",
                  },
                },
              },
              clubNotApproved: {
                summary: "Club is not approved",
                value: {
                  error: {
                    code: "CLUB_NOT_APPROVED",
                    message: "This club is not allowed to create events",
                  },
                },
              },
              scheduleInvalid: {
                summary: "Event schedule is no longer publishable",
                value: {
                  error: {
                    code: "EVENT_SCHEDULE_INVALID",
                    message: "Start time and registration deadline must be in the future",
                  },
                },
              },
            },
          },
        },
      },
      RegistrationConflict: {
        description: "The ticket cannot be created or changed in its current state",
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/ErrorResponse" },
            examples: {
              alreadyRegistered: {
                summary: "An active ticket already exists",
                value: {
                  error: {
                    code: "ALREADY_REGISTERED",
                    message: "You are already registered for this event",
                  },
                },
              },
              registrationClosed: {
                summary: "Deadline passed or event is not open",
                value: {
                  error: {
                    code: "REGISTRATION_CLOSED",
                    message: "The registration deadline has passed",
                  },
                },
              },
              eventCancelled: {
                summary: "Event was cancelled",
                value: {
                  error: { code: "EVENT_CANCELLED", message: "This event has been cancelled" },
                },
              },
              ticketCheckedIn: {
                summary: "Checked-in ticket cannot be cancelled",
                value: {
                  error: {
                    code: "TICKET_ALREADY_CHECKED_IN",
                    message: "A checked-in ticket cannot be cancelled",
                  },
                },
              },
            },
          },
        },
      },
      InvalidQrToken: {
        description: "No ticket matches the scanned QR token",
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/ErrorResponse" },
            example: {
              error: { code: "INVALID_QR_TOKEN", message: "No ticket matches this QR token" },
            },
          },
        },
      },
      CheckInConflict: {
        description: "The ticket cannot be checked in",
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/ErrorResponse" },
            examples: {
              alreadyCheckedIn: {
                summary: "Scanned twice, including a simultaneous scan",
                value: {
                  error: {
                    code: "ALREADY_CHECKED_IN",
                    message: "This ticket is already checked in",
                  },
                },
              },
              cancelledTicket: {
                summary: "Ticket was cancelled",
                value: {
                  error: {
                    code: "REGISTRATION_CANCELLED",
                    message: "A cancelled ticket cannot be checked in",
                  },
                },
              },
              waitlistedTicket: {
                summary: "Ticket is still on the waitlist",
                value: {
                  error: {
                    code: "REGISTRATION_WAITLISTED",
                    message: "A waitlisted ticket cannot be checked in",
                  },
                },
              },
              eventCancelled: {
                summary: "Event was cancelled",
                value: {
                  error: { code: "EVENT_CANCELLED", message: "This event has been cancelled" },
                },
              },
            },
          },
        },
      },
      StudentProfileMissing: {
        description: "The attendee has no student profile, so no points can be awarded",
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/ErrorResponse" },
            example: {
              error: {
                code: "STUDENT_PROFILE_MISSING",
                message: "The attendee has no student profile to award points to",
              },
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
          studentId: { type: "string", pattern: "^\\d{8}$", example: "25521234" },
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
        required: ["userId", "name", "status", "position", "joinedAt"],
        properties: {
          userId: { type: "integer", example: 5 },
          name: { type: "string", example: "Nguyen Van A" },
          studentId: { type: "string", nullable: true, example: "25521234" },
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
      EventAnnouncement: {
        type: "object",
        required: ["id", "message", "createdAt", "author"],
        properties: {
          id: { type: "integer", example: 7 },
          message: { type: "string", maxLength: 500 },
          createdAt: { type: "string", format: "date-time" },
          author: {
            type: "object",
            required: ["id", "name"],
            properties: {
              id: { type: "integer", example: 12 },
              name: { type: "string", example: "Nguyễn Minh Anh" },
            },
          },
        },
      },
      EventOrganizer: {
        type: "object",
        required: ["type", "id", "name"],
        properties: {
          type: { type: "string", enum: ["CLUB", "DEPARTMENT", "USER"] },
          id: { type: "integer", example: 1 },
          name: { type: "string", example: "CLB Lap trinh UIT" },
        },
      },
      Event: {
        type: "object",
        required: [
          "id",
          "name",
          "description",
          "coverUrl",
          "speaker",
          "status",
          "startTime",
          "endTime",
          "location",
          "trainingPoints",
          "capacity",
          "registrationDeadline",
          "createdAt",
          "organizer",
          "registeredCount",
          "waitlistCount",
          "seatsLeft",
          "isFull",
          "sourceUrl",
          "partnerName",
          "sourceCheckedAt",
          "phase",
          "tags",
        ],
        properties: {
          id: { type: "integer", example: 10 },
          name: { type: "string", example: "Workshop Git" },
          description: { type: "string", nullable: true },
          coverUrl: { type: "string", nullable: true },
          speaker: { type: "string", nullable: true },
          status: {
            type: "string",
            enum: ["DRAFT", "PUBLISHED", "ONGOING", "ENDED", "CANCELLED"],
          },
          startTime: { type: "string", format: "date-time" },
          endTime: {
            type: "string",
            format: "date-time",
            nullable: true,
            description: "Null when the event has no announced end time.",
          },
          location: { type: "string", example: "UIT Hall" },
          visibility: {
            type: "string",
            enum: ["PUBLIC", "CLUB_MEMBERS"],
            example: "PUBLIC",
            description: "PUBLIC is visible to everyone; CLUB_MEMBERS is restricted to active club members.",
          },
          trainingPoints: { type: "integer", example: 5 },
          capacity: {
            type: "integer",
            nullable: true,
            example: 100,
            description: "Null means no seat limit (no waitlist).",
          },
          registrationDeadline: { type: "string", format: "date-time" },
          createdAt: { type: "string", format: "date-time" },
          organizer: { $ref: "#/components/schemas/EventOrganizer" },
          registeredCount: { type: "integer", example: 0 },
          waitlistCount: { type: "integer", example: 0 },
          seatsLeft: { type: "integer", nullable: true, example: 100 },
          isFull: { type: "boolean", example: false },
          sourceUrl: {
            type: "string",
            nullable: true,
            description: "Announcement the event description was taken from.",
          },
          partnerName: { type: "string", nullable: true },
          
          sourceCheckedAt: { type: "string", format: "date-time", nullable: true },
          tags: {
            type: "array",
            description: "Curated topics, at most three per event.",
            items: { $ref: "#/components/schemas/Tag" },
          },
          phase: {
            type: "string",
            enum: ["UPCOMING", "ONGOING", "ENDED"],
            description:
              "Derived from start and end time; STATUS still describes the record itself.",
          },
        },
      },
      EventViewer: {
        type: "object",
        nullable: true,
        required: ["canManage"],
        properties: {
          canManage: {
            type: "boolean",
            description: "True for an active club OWNER/OFFICER or matching department STAFF.",
          },
        },
      },
      EventCreateRequest: {
        type: "object",
        additionalProperties: false,
        required: [
          "organizer",
          "name",
          "startTime",
          "location",
          "trainingPoints",
          "registrationDeadline",
        ],
        properties: {
          organizer: {
            type: "object",
            additionalProperties: false,
            required: ["type", "id"],
            properties: {
              type: { type: "string", enum: ["CLUB", "DEPARTMENT"] },
              id: { type: "integer", example: 1 },
            },
          },
          name: { type: "string", minLength: 1, maxLength: 191 },
          description: { type: "string", maxLength: 10000, nullable: true },
          coverUrl: { type: "string", format: "uri", maxLength: 500, nullable: true },
          speaker: { type: "string", maxLength: 191, nullable: true },
          startTime: { type: "string", format: "date-time" },
          endTime: { type: "string", format: "date-time", nullable: true },
          location: { type: "string", minLength: 1, maxLength: 191 },
          trainingPoints: { type: "integer", minimum: 0, example: 5 },
          capacity: { type: "integer", minimum: 1, nullable: true, example: 100 },
          registrationDeadline: { type: "string", format: "date-time" },
          tagIds: {
            type: "array",
            maxItems: 3,
            items: { type: "integer" },
            description: "Ids from GET /tags. Replaces the event's topics.",
          },
          visibility: {
            type: "string",
            enum: ["PUBLIC", "CLUB_MEMBERS"],
            description: "Only supported when organizer.type is CLUB. Defaults to PUBLIC.",
          },
        },
      },
      EventUpdateRequest: {
        type: "object",
        additionalProperties: false,
        minProperties: 1,
        properties: {
          name: { type: "string", minLength: 1, maxLength: 191 },
          description: { type: "string", maxLength: 10000, nullable: true },
          coverUrl: { type: "string", format: "uri", maxLength: 500, nullable: true },
          speaker: { type: "string", maxLength: 191, nullable: true },
          startTime: { type: "string", format: "date-time" },
          endTime: { type: "string", format: "date-time" },
          location: { type: "string", minLength: 1, maxLength: 191 },
          trainingPoints: { type: "integer", minimum: 0 },
          capacity: { type: "integer", minimum: 1 },
          registrationDeadline: { type: "string", format: "date-time" },
          visibility: { type: "string", enum: ["PUBLIC", "CLUB_MEMBERS"] },
        },
      },
      Tag: {
        type: "object",
        required: ["id", "name", "slug"],
        properties: {
          id: { type: "integer", example: 1 },
          name: { type: "string", example: "AI & Dữ liệu" },
          slug: { type: "string", example: "ai-data" },
          eventCount: { type: "integer", example: 4 },
        },
      },
      EventResponse: {
        type: "object",
        required: ["data"],
        properties: {
          data: { $ref: "#/components/schemas/Event" },
        },
      },
      ManagedEvent: {
        allOf: [
          { $ref: "#/components/schemas/Event" },
          {
            type: "object",
            required: ["checkedInCount"],
            properties: {
              checkedInCount: {
                type: "integer",
                description: "Tickets with checked_in_at set.",
                example: 25,
              },
            },
          },
        ],
      },
      MyOrganizer: {
        type: "object",
        required: ["type", "id", "name"],
        properties: {
          type: { type: "string", enum: ["CLUB", "DEPARTMENT"] },
          id: { type: "integer", example: 1 },
          name: { type: "string", example: "CLB Lập trình Web – WebDev Studios" },
        },
      },
      MyEventsResponse: {
        type: "object",
        required: ["data", "meta"],
        properties: {
          data: { type: "array", items: { $ref: "#/components/schemas/ManagedEvent" } },
          meta: { $ref: "#/components/schemas/PaginationMeta" },
        },
      },
      MyOrganizersResponse: {
        type: "object",
        required: ["data"],
        properties: {
          data: { type: "array", items: { $ref: "#/components/schemas/MyOrganizer" } },
        },
      },
      RegistrationTicket: {
        type: "object",
        required: ["id", "status", "qrToken", "waitlistPosition"],
        properties: {
          id: { type: "integer", example: 88 },
          status: { type: "string", enum: ["REGISTERED", "WAITLISTED", "CANCELLED"] },
          qrToken: {
            type: "string",
            nullable: true,
            description:
              "64 hex characters from crypto.randomBytes(32) while REGISTERED; null while WAITLISTED or CANCELLED.",
            example: "0000000000000000000000000000000000000000000000000000000000000000",
          },
          waitlistPosition: {
            type: "integer",
            nullable: true,
            description:
              "Position among WAITLISTED rows ordered by (created_at, id); null when not waitlisted.",
            example: null,
          },
        },
      },
      RegistrationTicketResponse: {
        type: "object",
        required: ["data"],
        properties: {
          data: { $ref: "#/components/schemas/RegistrationTicket" },
        },
      },
      RegistrationEvent: {
        type: "object",
        required: [
          "id",
          "name",
          "status",
          "startTime",
          "endTime",
          "location",
          "coverUrl",
          "trainingPoints",
          "capacity",
          "organizer",
        ],
        properties: {
          id: { type: "integer", example: 10 },
          name: { type: "string", example: "Workshop Git" },
          status: {
            type: "string",
            enum: ["DRAFT", "PUBLISHED", "ONGOING", "ENDED", "CANCELLED"],
          },
          startTime: { type: "string", format: "date-time" },
          endTime: { type: "string", format: "date-time" },
          location: { type: "string", example: "UIT Hall" },
          coverUrl: { type: "string", nullable: true },
          trainingPoints: { type: "integer", example: 5 },
          capacity: { type: "integer", example: 100 },
          organizer: { $ref: "#/components/schemas/EventOrganizer" },
        },
      },
      MyRegistration: {
        allOf: [
          { $ref: "#/components/schemas/RegistrationTicket" },
          {
            type: "object",
            required: ["checkedInAt", "createdAt", "event"],
            properties: {
              checkedInAt: { type: "string", format: "date-time", nullable: true },
              createdAt: { type: "string", format: "date-time" },
              event: { $ref: "#/components/schemas/RegistrationEvent" },
            },
          },
        ],
      },
      MyRegistrationsResponse: {
        type: "object",
        required: ["data"],
        properties: {
          data: { type: "array", items: { $ref: "#/components/schemas/MyRegistration" } },
        },
      },
      CheckInRequest: {
        type: "object",
        additionalProperties: false,
        required: ["qrToken"],
        properties: {
          qrToken: {
            type: "string",
            minLength: 1,
            maxLength: 255,
            description: "The value rendered as the ticket QR code.",
          },
        },
      },
      CheckInResult: {
        type: "object",
        required: ["data"],
        properties: {
          data: {
            type: "object",
            required: [
              "registrationId",
              "checkedInAt",
              "pointsAwarded",
              "attendee",
              "event",
            ],
            properties: {
              registrationId: { type: "integer", example: 88 },
              checkedInAt: { type: "string", format: "date-time" },
              pointsAwarded: { type: "integer", example: 5 },
              attendee: {
                type: "object",
                required: ["name", "studentId", "className"],
                properties: {
                  name: { type: "string", example: "Nguyen Van A" },
                  studentId: { type: "string", example: "25521234" },
                  className: { type: "string", nullable: true, example: "KTMT2022" },
                },
              },
              event: {
                type: "object",
                required: ["id", "name"],
                properties: {
                  id: { type: "integer", example: 10 },
                  name: { type: "string", example: "Workshop Git" },
                },
              },
            },
          },
        },
      },
      TrainingPointLog: {
        type: "object",
        required: ["id", "points", "semester", "createdAt", "event"],
        properties: {
          id: { type: "integer", example: 5 },
          points: { type: "integer", example: 6 },
          semester: { type: "string", example: "2026-1" },
          createdAt: { type: "string", format: "date-time" },
          event: {
            type: "object",
            required: ["id", "name", "startTime", "status"],
            properties: {
              id: { type: "integer", example: 4 },
              name: { type: "string", example: "Ngay hoi CLB UIT" },
              startTime: { type: "string", format: "date-time" },
              status: {
                type: "string",
                enum: ["DRAFT", "PUBLISHED", "ONGOING", "ENDED", "CANCELLED"],
              },
            },
          },
        },
      },
      TrainingPointsResult: {
        type: "object",
        required: ["data"],
        properties: {
          data: {
            type: "object",
            required: ["semester", "totalPoints", "logs", "semesters"],
            properties: {
              semester: {
                type: "string",
                description: "The semester that was summed, resolved in Asia/Ho_Chi_Minh.",
                example: "2026-1",
              },
              totalPoints: { type: "integer", example: 12 },
              logs: {
                type: "array",
                items: { $ref: "#/components/schemas/TrainingPointLog" },
              },
              semesters: {
                type: "array",
                description:
                  "Every semester the caller has points in, newest first. Not affected by the semester filter.",
                items: {
                  type: "object",
                  required: ["semester", "total"],
                  properties: {
                    semester: { type: "string", example: "2026-1" },
                    total: { type: "integer", example: 12 },
                  },
                },
              },
            },
          },
        },
      },
    },
  },
};

import express from "express";
import request from "supertest";
import { authenticate, requireRole } from "../src/middlewares/auth.ts";
import { errorHandler } from "../src/middlewares/error-handler.ts";
import { signTestToken } from "./helpers/auth.ts";

/**
 * A test-only app proves both middleware in isolation without adding a dummy
 * production endpoint.
 */
const app = express();

app.get("/probe/admin", authenticate, requireRole("ADMIN"), (req, res) => {
  res.status(200).json({ data: { id: req.auth?.id, role: req.auth?.role } });
});
app.get("/probe/unguarded", requireRole("ADMIN"), (_req, res) => {
  res.status(200).json({ data: { unreachable: true } });
});
app.use(errorHandler);

describe("requireRole", () => {
  it("returns 403 FORBIDDEN for an authenticated student", async () => {
    const response = await request(app)
      .get("/probe/admin")
      .set("Authorization", `Bearer ${signTestToken("STUDENT", 7)}`);

    expect(response.status).toBe(403);
    expect(response.body).toEqual({
      error: {
        code: "FORBIDDEN",
        message: "You do not have permission for this action",
      },
    });
  });

  it("allows an authenticated admin through", async () => {
    const response = await request(app)
      .get("/probe/admin")
      .set("Authorization", `Bearer ${signTestToken("ADMIN", 8)}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ data: { id: 8, role: "ADMIN" } });
  });

  it("fails closed with 401 when used without authenticate", async () => {
    const response = await request(app).get("/probe/unguarded");

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHENTICATED");
  });
});

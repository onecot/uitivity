import request from "supertest";
import { createApp } from "../src/app.ts";

const app = createApp();

describe("error format", () => {
  it("returns the error envelope for unknown routes", async () => {
    const response = await request(app).get("/api/v1/does-not-exist");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: {
        code: "NOT_FOUND",
        message: expect.stringContaining("/api/v1/does-not-exist"),
      },
    });
  });

  it("does not leak stack traces", async () => {
    const response = await request(app).get("/api/v1/does-not-exist");

    expect(response.body).not.toHaveProperty("stack");
    expect(response.body.error).not.toHaveProperty("stack");
  });
});

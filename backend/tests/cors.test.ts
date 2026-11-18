import request from "supertest";
import { createApp } from "../src/app.ts";

const app = createApp();
const allowedOrigin = process.env.CORS_ORIGIN ?? "";

describe("CORS", () => {
  it("answers an allowed preflight with exact-origin headers", async () => {
    const response = await request(app)
      .options("/api/v1/auth/login")
      .set("Origin", allowedOrigin)
      .set("Access-Control-Request-Method", "POST")
      .set("Access-Control-Request-Headers", "content-type, authorization");

    expect(response.status).toBe(204);
    expect(response.headers["access-control-allow-origin"]).toBe(allowedOrigin);
    expect(response.headers["access-control-allow-methods"]).toContain("POST");
    expect(response.headers["access-control-allow-headers"]).toContain("Authorization");
    expect(response.headers.vary).toContain("Origin");
  });

  it("does not grant CORS access to another origin", async () => {
    const response = await request(app)
      .options("/api/v1/auth/login")
      .set("Origin", "https://attacker.example")
      .set("Access-Control-Request-Method", "POST");

    expect(response.status).toBe(403);
    expect(response.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("adds the allowed origin to ordinary responses and omits it otherwise", async () => {
    const allowed = await request(app)
      .get("/api/v1/health")
      .set("Origin", allowedOrigin);
    const noOrigin = await request(app).get("/api/v1/health");

    expect(allowed.headers["access-control-allow-origin"]).toBe(allowedOrigin);
    expect(noOrigin.headers["access-control-allow-origin"]).toBeUndefined();
  });
});

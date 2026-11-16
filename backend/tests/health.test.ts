import request from "supertest";
import { createApp } from "../src/app.ts";

const app = createApp();

describe("GET /api/v1/health", () => {
  it("answers 200 with the success envelope", async () => {
    const response = await request(app).get("/api/v1/health");

    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toMatch(/application\/json/);
    expect(response.body).toEqual({
      data: {
        ok: true,
        db: expect.stringMatching(/^(up|down)$/),
        uptimeSeconds: expect.any(Number),
        timestamp: expect.any(String),
      },
    });
  });

  it("reports the database state without failing the request", async () => {
    const response = await request(app).get("/api/v1/health");

    expect(response.status).toBe(200);
    expect(["up", "down"]).toContain(response.body.data.db);
    expect(Number.isNaN(Date.parse(response.body.data.timestamp))).toBe(false);
  });
});

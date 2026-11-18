import express from "express";
import request from "supertest";
import { errorHandler } from "../src/middlewares/error-handler.ts";
import { validate } from "../src/middlewares/validate.ts";
import {
  MAX_PAGE_SIZE,
  buildPaginationMeta,
  paginationQuerySchema,
  toPrismaPagination,
  type PaginationQuery,
} from "../src/validators/pagination.ts";

/** A throwaway route: the skeleton has no list endpoint yet. */
function buildTestApp() {
  const app = express();
  app.get("/items", validate({ query: paginationQuerySchema }), (req, res) => {
    res.json({ data: [], meta: buildPaginationMeta(req.query as unknown as PaginationQuery, 0) });
  });
  app.use(errorHandler);
  return app;
}

const app = buildTestApp();

describe("pagination validator", () => {
  it("applies defaults when no query is sent", async () => {
    const response = await request(app).get("/items");

    expect(response.status).toBe(200);
    expect(response.body.meta).toEqual({ page: 1, limit: 20, total: 0, totalPages: 0 });
  });

  it("coerces string query values to numbers", async () => {
    const response = await request(app).get("/items?page=3&limit=5");

    expect(response.body.meta).toEqual({ page: 3, limit: 5, total: 0, totalPages: 0 });
  });

  it("rejects a limit above the maximum with VALIDATION_ERROR", async () => {
    const response = await request(app).get(`/items?limit=${MAX_PAGE_SIZE + 1}`);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(response.body.error.details[0].path).toBe("limit");
  });
});

describe("pagination helpers", () => {
  it("converts a page to a Prisma skip/take", () => {
    expect(toPrismaPagination({ page: 4, limit: 25 })).toEqual({ skip: 75, take: 25 });
  });

  it("rounds totalPages up", () => {
    expect(buildPaginationMeta({ page: 1, limit: 20 }, 41).totalPages).toBe(3);
  });
});

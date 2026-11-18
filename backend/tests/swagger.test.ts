import { openApiSpec } from "../src/config/swagger.ts";

type OpenApiDoc = {
  paths: Record<string, Record<string, { responses: Record<string, unknown> }>>;
  components: { schemas: Record<string, unknown> };
};

const spec = openApiSpec as unknown as OpenApiDoc;

describe("OpenAPI auth contract", () => {
  it("documents all three auth operations and their error responses", () => {
    expect(Object.keys(spec.paths["/auth/register"]?.post?.responses ?? {})).toEqual(
      expect.arrayContaining(["201", "400", "409", "500"]),
    );
    expect(Object.keys(spec.paths["/auth/login"]?.post?.responses ?? {})).toEqual(
      expect.arrayContaining(["200", "400", "401", "500"]),
    );
    expect(Object.keys(spec.paths["/auth/me"]?.get?.responses ?? {})).toEqual(
      expect.arrayContaining(["200", "401", "500"]),
    );
  });

  it("never documents a password hash in a public user schema", () => {
    expect(JSON.stringify(spec.components.schemas.User)).not.toMatch(
      /passwordHash|password_hash/,
    );
  });
});

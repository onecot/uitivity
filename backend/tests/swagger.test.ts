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

  it("documents event creation, editing, publishing, cancellation, and errors", () => {
    expect(Object.keys(spec.paths["/events"] ?? {})).toEqual(
      expect.arrayContaining(["get", "post"]),
    );
    expect(Object.keys(spec.paths["/events/{id}"] ?? {})).toEqual(
      expect.arrayContaining(["get", "patch"]),
    );
    expect(Object.keys(spec.paths["/events"]?.post?.responses ?? {})).toEqual(
      expect.arrayContaining(["201", "400", "401", "403", "422", "500"]),
    );
    expect(Object.keys(spec.paths["/events/{id}/publish"]?.post?.responses ?? {})).toEqual(
      expect.arrayContaining(["200", "401", "403", "404", "409"]),
    );
    expect(Object.keys(spec.paths["/events/{id}/cancel"]?.post?.responses ?? {})).toEqual(
      expect.arrayContaining(["200", "401", "403", "404", "409"]),
    );
  });

  it("documents registration, waitlist, and cancellation endpoints", () => {
    expect(Object.keys(spec.paths["/events/{id}/registrations"] ?? {})).toEqual(["post"]);
    expect(Object.keys(spec.paths["/me/registrations"] ?? {})).toEqual(["get"]);
    expect(Object.keys(spec.paths["/registrations/{id}"] ?? {})).toEqual(["delete"]);
    expect(Object.keys(spec.paths["/events/{id}/registrations"]?.post?.responses ?? {})).toEqual(
      expect.arrayContaining(["201", "400", "401", "403", "404", "409", "500"]),
    );
    expect(Object.keys(spec.paths["/me/registrations"]?.get?.responses ?? {})).toEqual(
      expect.arrayContaining(["200", "401", "500"]),
    );
    expect(Object.keys(spec.paths["/registrations/{id}"]?.delete?.responses ?? {})).toEqual(
      expect.arrayContaining(["204", "400", "401", "403", "404", "409", "500"]),
    );
  });

  it("documents check-in and training points", () => {
    expect(Object.keys(spec.paths["/check-in"] ?? {})).toEqual(["post"]);
    expect(Object.keys(spec.paths["/me/training-points"] ?? {})).toEqual(["get"]);
    expect(Object.keys(spec.paths["/check-in"]?.post?.responses ?? {})).toEqual(
      expect.arrayContaining(["200", "400", "401", "403", "404", "409", "422", "500"]),
    );
    expect(Object.keys(spec.paths["/me/training-points"]?.get?.responses ?? {})).toEqual(
      expect.arrayContaining(["200", "400", "401", "403", "500"]),
    );
  });

  it("documents the organizer views", () => {
    expect(Object.keys(spec.paths["/me/events"] ?? {})).toEqual(["get"]);
    expect(Object.keys(spec.paths["/me/organizers"] ?? {})).toEqual(["get"]);
    expect(Object.keys(spec.paths["/me/events"]?.get?.responses ?? {})).toEqual(
      expect.arrayContaining(["200", "400", "401", "500"]),
    );
    expect(Object.keys(spec.paths["/me/organizers"]?.get?.responses ?? {})).toEqual(
      expect.arrayContaining(["200", "401", "500"]),
    );
  });
});

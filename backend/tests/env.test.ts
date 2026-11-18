import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

describe("environment boot guard", () => {
  it("refuses to load when JWT_SECRET is missing", () => {
    const cwd = mkdtempSync(join(tmpdir(), "uitivity-env-"));
    const envModuleUrl = pathToFileURL(
      resolve(import.meta.dirname, "..", "src", "config", "env.ts"),
    ).href;
    const childEnv: NodeJS.ProcessEnv = { ...process.env };
    delete childEnv.JWT_SECRET;

    try {
      const result = spawnSync(
        process.execPath,
        ["--input-type=module", "--eval", `import(${JSON.stringify(envModuleUrl)})`],
        { cwd, env: childEnv, encoding: "utf8" },
      );

      expect(result.status).toBe(1);
      expect(result.stderr).toContain("JWT_SECRET");
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  });

  it("requires an exact CORS origin in production", () => {
    const cwd = mkdtempSync(join(tmpdir(), "uitivity-env-"));
    const envModuleUrl = pathToFileURL(
      resolve(import.meta.dirname, "..", "src", "config", "env.ts"),
    ).href;
    const childEnv: NodeJS.ProcessEnv = { ...process.env, NODE_ENV: "production" };
    delete childEnv.CORS_ORIGIN;

    try {
      const result = spawnSync(
        process.execPath,
        ["--input-type=module", "--eval", `import(${JSON.stringify(envModuleUrl)})`],
        { cwd, env: childEnv, encoding: "utf8" },
      );

      expect(result.status).toBe(1);
      expect(result.stderr).toContain("CORS_ORIGIN");
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  });
});

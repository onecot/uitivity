#!/usr/bin/env node
/**
 * Jest needs `--experimental-vm-modules` to run ES modules, but that flag has to
 * be passed to Node, not to Jest. Resolving Jest here keeps the command working
 * regardless of whether npm hoisted it to the repository root.
 */
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const jestManifestPath = require.resolve("jest/package.json");
const jestManifest = require("jest/package.json");
const binPath = typeof jestManifest.bin === "string" ? jestManifest.bin : jestManifest.bin.jest;
const jestEntry = join(dirname(jestManifestPath), binPath);

const child = spawn(process.execPath, ["--experimental-vm-modules", jestEntry, ...process.argv.slice(2)], {
  stdio: "inherit",
});

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 1);
});

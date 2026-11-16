#!/usr/bin/env node
/**
 * Runs the backend and the frontend with one command, prefixing their output.
 * Kept dependency-free on purpose: no concurrently / npm-run-all.
 */
import { spawn } from "node:child_process";

const targets = [
  { name: "api", script: "dev:backend" },
  { name: "web", script: "dev:frontend" },
];

let shuttingDown = false;

const children = targets.map(({ name, script }) => {
  const child = spawn("npm", ["run", script], {
    stdio: ["ignore", "pipe", "pipe"],
    env: process.env,
    shell: process.platform === "win32",
  });

  const prefix = `[${name}]`;
  for (const stream of [child.stdout, child.stderr]) {
    let buffer = "";
    stream.setEncoding("utf8");
    stream.on("data", (chunk) => {
      buffer += chunk;
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        process.stdout.write(`${prefix} ${line}\n`);
      }
    });
  }

  child.on("exit", (code) => {
    if (code !== 0 && code !== null) {
      process.stderr.write(`${prefix} exited with code ${code}\n`);
      shutdown(code);
    }
  });

  return child;
});

function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    child.kill("SIGTERM");
  }
  setTimeout(() => process.exit(code), 300).unref();
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

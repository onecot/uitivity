import { API_PREFIX, DOCS_PATH, createApp } from "./app.ts";
import { env } from "./config/env.ts";
import { isDatabaseReachable, prisma } from "./config/prisma.ts";

const app = createApp();

const server = app.listen(env.PORT, () => {
  console.log(`[api] listening on http://localhost:${env.PORT}${API_PREFIX}`);
  console.log(`[api] docs at http://localhost:${env.PORT}${DOCS_PATH}`);

  void isDatabaseReachable().then((reachable) => {
    console.log(`[api] database ${reachable ? "reachable" : "unreachable"}`);
  });
});

let shuttingDown = false;

function shutdown(signal: NodeJS.Signals): void {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[api] ${signal} received, closing server`);

  server.close(() => {
    void prisma.$disconnect().finally(() => process.exit(0));
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

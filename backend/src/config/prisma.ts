import { readFileSync } from "node:fs";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../../generated/prisma/client.ts";
import { env } from "./env.ts";

/**
 * Prisma 7 talks to MySQL through a driver adapter. The connection details come
 * from the same DATABASE_URL that the Prisma CLI uses, so there is one source of
 * truth for the connection string.
 */
const databaseUrl = new URL(env.DATABASE_URL);

/**
 * Managed MySQL requires verified TLS. The CA can be supplied either as PEM
 * contents (for one-line host dashboards) or as a path to a PEM file.
 */
function readDatabaseCa(value: string): string {
  if (value.includes("BEGIN CERTIFICATE")) {
    return value;
  }
  return readFileSync(value, "utf8");
}

const ssl = env.DATABASE_SSL_CA
  ? { ca: readDatabaseCa(env.DATABASE_SSL_CA), rejectUnauthorized: true }
  : undefined;

const adapter = new PrismaMariaDb({
  host: databaseUrl.hostname,
  port: Number(databaseUrl.port || 3306),
  user: decodeURIComponent(databaseUrl.username),
  password: decodeURIComponent(databaseUrl.password),
  database: databaseUrl.pathname.replace(/^\//, ""),
  connectionLimit: 5,
  // Keep the health probe honest: a dead MySQL must fail fast instead of
  // leaving a query hanging in the background.
  connectTimeout: 1000,
  acquireTimeout: 2000,
  ...(ssl ? { ssl } : {}),
});

export const prisma = new PrismaClient({ adapter });

/**
 * Health probe. Never throws: a down database is reported as `false` so the
 * HTTP layer decides what status code that deserves.
 */
export async function isDatabaseReachable(timeoutMs = 2000): Promise<boolean> {
  let timer: NodeJS.Timeout | undefined;
  try {
    await Promise.race([
      prisma.$queryRaw`SELECT 1`,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("Database probe timed out")), timeoutMs);
      }),
    ]);
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

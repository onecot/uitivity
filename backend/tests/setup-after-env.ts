import { afterAll } from "@jest/globals";
import { prisma } from "../src/config/prisma.ts";

/**
 * The Prisma client keeps a connection pool and a lazily loaded query compiler.
 * Closing it lets Jest exit instead of warning about open handles.
 */
afterAll(async () => {
  await prisma.$disconnect();
});

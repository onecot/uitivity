/**
 * Gives every demo student account (`<mssv>@gm.uit.edu.vn`) the shared demo
 * password so the class can log in after a data reset or a hand-made import.
 *
 * Safety: dry run by default, local hosts only, only touches STUDENT accounts
 * whose email is on the `gm.uit.edu.vn` domain.
 *
 * Run: npm run db:demo-passwords            (report only)
 *      npm run db:demo-passwords -- --apply (write)
 */
import bcrypt from "bcrypt";
import { BCRYPT_COST } from "../src/config/auth.ts";
import { prisma } from "../src/config/prisma.ts";

const DEMO_PASSWORD = "UitDemo@2026";
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);
const apply = new Set(process.argv.slice(2)).has("--apply");
const DOMAIN = "@gm.uit.edu.vn";

async function main(): Promise<void> {
  const rawUrl = process.env.DATABASE_URL;
  if (!rawUrl) {
    throw new Error("DATABASE_URL is required");
  }

  const host = new URL(rawUrl).hostname;
  if (!LOCAL_HOSTS.has(host)) {
    throw new Error(`refusing remote host ${host}; this script only writes to localhost`);
  }

  const students = await prisma.user.findMany({
    where: { role: "STUDENT", email: { endsWith: DOMAIN } },
    select: { id: true, email: true },
    orderBy: { id: "asc" },
  });

  console.log(`[demo-passwords] ${students.length} demo students on ${host} (${apply ? "apply" : "dry run"})`);

  const ids = students.map((student) => student.id);
  console.log(`  ids ${ids[0] ?? "-"}..${ids[ids.length - 1] ?? "-"}`);

  if (!apply) {
    console.log("[demo-passwords] dry run only; pass --apply to write");
    return;
  }

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, BCRYPT_COST);
  const result = await prisma.user.updateMany({
    where: { id: { in: ids } },
    data: { passwordHash },
  });

  console.log(`[demo-passwords] updated ${result.count} accounts to the demo password`);
}

main()
  .catch((error: unknown) => {
    console.error("[demo-passwords] failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

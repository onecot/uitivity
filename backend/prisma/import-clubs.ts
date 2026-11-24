/**
 * Adds the UIT clubs/teams listed in `prisma/data/uit-clubs.json`.
 *
 * Safety rules, same as the event importer:
 *   - dry-run by default; nothing is written without `--apply`;
 *   - refuses any host other than localhost;
 *   - insert-only: a club whose name already exists is skipped, never updated;
 *   - never deletes a club, member or event.
 *
 * Run: npm run db:import-clubs            (dry run)
 *      npm run db:import-clubs -- --apply (write)
 */
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { prisma } from "../src/config/prisma.ts";

const DATA_FILE = join(dirname(fileURLToPath(import.meta.url)), "data/uit-clubs.json");
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);
const TRANSACTION_TIMEOUT_MS = 30_000;

const clubRecordSchema = z
  .object({
    name: z.string().trim().min(1).max(191),
    description: z.string().trim().min(1).max(2_000).nullable(),
    logoUrl: z.string().trim().max(500).nullable(),
    status: z.enum(["PENDING", "APPROVED", "REJECTED"]),
  })
  .strict();

type ClubRecord = z.infer<typeof clubRecordSchema>;

const apply = new Set(process.argv.slice(2)).has("--apply");

function fail(message: string): never {
  console.error(`[import-clubs] ${message}`);
  process.exit(1);
}

function describeTarget(rawUrl: string | undefined): string {
  if (!rawUrl) {
    fail("DATABASE_URL is required");
  }
  const url = new URL(rawUrl);
  return `${url.hostname}:${url.port || "3306"}/${url.pathname.replace(/^\//, "") || "(none)"}`;
}

async function readRecords(): Promise<ClubRecord[]> {
  let raw: string;
  try {
    raw = await readFile(DATA_FILE, "utf8");
  } catch {
    fail(`Cannot read ${DATA_FILE}`);
  }

  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) {
    fail(`${DATA_FILE} must contain a JSON array`);
  }

  return parsed.map((item, index) => {
    const result = clubRecordSchema.safeParse(item);
    if (!result.success) {
      fail(`record #${index}: ${result.error.issues.map((issue) => issue.message).join(", ")}`);
    }
    return result.data;
  });
}

async function main(): Promise<void> {
  const target = describeTarget(process.env.DATABASE_URL);
  const host = new URL(process.env.DATABASE_URL ?? "").hostname;

  if (!LOCAL_HOSTS.has(host)) {
    fail(`refusing remote host ${host}; this importer only writes to localhost`);
  }

  console.log(`[import-clubs] target ${target} (${apply ? "apply" : "dry run"})`);

  const records = await readRecords();
  const plan: Array<{ record: ClubRecord; action: "create" | "skip"; reason?: string }> = [];

  for (const record of records) {
    const existing = await prisma.club.findFirst({ where: { name: record.name } });
    plan.push(
      existing
        ? { record, action: "skip", reason: `already exists as club #${existing.id}` }
        : { record, action: "create" },
    );
  }

  for (const item of plan) {
    console.log(`  ${item.action.padEnd(6)} ${item.record.name}${item.reason ? ` (${item.reason})` : ""}`);
  }

  const toCreate = plan.filter((item) => item.action === "create").length;
  console.log(`[import-clubs] ${records.length} records: ${toCreate} to create, ${records.length - toCreate} skipped`);

  if (!apply) {
    console.log("[import-clubs] dry run only; pass --apply to write");
    return;
  }

  await prisma.$transaction(
    async (tx) => {
      for (const item of plan) {
        if (item.action !== "create") {
          continue;
        }
        await tx.club.create({ data: item.record });
      }
    },
    { timeout: TRANSACTION_TIMEOUT_MS },
  );

  console.log(`[import-clubs] created ${toCreate} clubs`);
  console.log(`[import-clubs] clubs in database: ${await prisma.club.count()}`);
}

main()
  .catch((error: unknown) => {
    console.error("[import-clubs] failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

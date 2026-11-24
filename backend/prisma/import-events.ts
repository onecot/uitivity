/**
 * Imports LISTED events (curated public UIT announcements) from
 * `prisma/data/uit-events.json` into the local `events` table.
 *
 * Safety rules:
 *   - dry-run by default; nothing is written without `--apply`;
 *   - refuses any host other than localhost;
 *   - one transaction for the whole run, so a failure leaves no partial import;
 *   - never deletes a row, never touches users, registrations or points;
 *   - an event that matches a MANAGED row is refused instead of overwritten.
 *
 * Run: npm run db:import-events            (dry run)
 *      npm run db:import-events -- --apply (write)
 */
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createInterface } from "node:readline/promises";
import { prisma } from "../src/config/prisma.ts";
import {
  decideImportAction,
  describeIssues,
  importRecordSchema,
  mapRecordToRow,
  type ImportRecord,
  type ListedEventRow,
} from "../src/services/listed-event-import.ts";

const DATA_FILE = join(dirname(fileURLToPath(import.meta.url)), "data/uit-events.json");
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);
const TRANSACTION_TIMEOUT_MS = 30_000;

type Plan = {
  record: ImportRecord;
  row: ListedEventRow;
  action: "create" | "update" | "unchanged" | "skip";
  reason?: string;
  eventId?: number;
};

const args = new Set(process.argv.slice(2));
const apply = args.has("--apply");
const allowRemote = args.has("--allow-remote");

function fail(message: string): never {
  console.error(`[import-events] ${message}`);
  process.exit(1);
}

/** Only host:port/database, never the password. */
function describeTarget(rawUrl: string | undefined): string {
  if (!rawUrl) {
    fail("DATABASE_URL is required");
  }

  const url = new URL(rawUrl);
  const database = url.pathname.replace(/^\//, "") || "(none)";
  return `${url.hostname}:${url.port || "3306"}/${database}`;
}

async function confirmRemoteHost(target: string): Promise<void> {
  if (process.env.IMPORT_ALLOW_REMOTE !== "yes") {
    fail("Remote host refused: set IMPORT_ALLOW_REMOTE=yes and pass --allow-remote");
  }
  if (!process.stdin.isTTY) {
    fail("Remote host refused: confirmation needs an interactive terminal");
  }

  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await prompt.question(
    `This will WRITE to ${target}. Type the database name to continue: `,
  );
  prompt.close();

  if (answer.trim() !== new URL(process.env.DATABASE_URL ?? "").pathname.replace(/^\//, "")) {
    fail("Confirmation failed; nothing was written");
  }
}

async function readRecords(): Promise<{ records: ImportRecord[]; rejected: Array<{ title: string; reasons: string[] }> }> {
  let raw: string;
  try {
    raw = await readFile(DATA_FILE, "utf8");
  } catch {
    fail(`Cannot read ${DATA_FILE}`);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    fail(`Invalid JSON in ${DATA_FILE}: ${error instanceof Error ? error.message : error}`);
  }

  if (!Array.isArray(parsed)) {
    fail(`${DATA_FILE} must contain a JSON array`);
  }

  const records: ImportRecord[] = [];
  const rejected: Array<{ title: string; reasons: string[] }> = [];

  for (const [index, item] of parsed.entries()) {
    const result = importRecordSchema.safeParse(item);

    if (result.success) {
      records.push(result.data);
    } else {
      const title =
        typeof item === "object" && item !== null && "title" in item
          ? String((item as { title: unknown }).title)
          : `record #${index}`;
      rejected.push({ title, reasons: describeIssues(result.error) });
    }
  }

  return { records, rejected };
}

async function buildPlan(records: ImportRecord[]): Promise<Plan[]> {
  const plan: Plan[] = [];

  for (const record of records) {
    const row = mapRecordToRow(record);
    const existing = await prisma.event.findUnique({
      where: { sourceUrl_startTime: { sourceUrl: row.sourceUrl, startTime: row.startTime } },
      select: {
        id: true,
        listingType: true,
        name: true,
        description: true,
        coverUrl: true,
        speaker: true,
        startTime: true,
        endTime: true,
        location: true,
        trainingPoints: true,
        capacity: true,
        registrationDeadline: true,
        status: true,
        sourceUrl: true,
        registrationUrl: true,
        partnerName: true,
        sourceChannel: true,
        sourceCheckedAt: true,
      },
    });

    const decision = decideImportAction(existing, row);

    plan.push(
      decision.action === "skip"
        ? { record, row, action: "skip", reason: decision.reason }
        : decision.action === "unchanged"
          ? { record, row, action: "unchanged", eventId: decision.eventId }
          : decision.action === "update"
            ? { record, row, action: "update", eventId: decision.eventId }
            : { record, row, action: "create" },
    );
  }

  return plan;
}

type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

async function resolveOrganizerId(tx: Tx, unitName: string): Promise<number> {
  const department =
    (await tx.department.findFirst({ where: { name: unitName } })) ??
    (await tx.department.create({ data: { name: unitName } }));

  const organizer =
    (await tx.organizer.findFirst({
      where: { type: "DEPARTMENT", departmentId: department.id },
    })) ??
    (await tx.organizer.create({
      data: { type: "DEPARTMENT", departmentId: department.id },
    }));

  return organizer.id;
}

function printPlan(plan: Plan[]): void {
  for (const item of plan) {
    const suffix = item.reason ? ` (${item.reason})` : "";
    console.log(
      `  ${item.action.padEnd(9)} ${item.row.startTime.toISOString()}  ${item.record.title}${suffix}`,
    );
  }
}

async function main(): Promise<void> {
  const target = describeTarget(process.env.DATABASE_URL);
  const host = new URL(process.env.DATABASE_URL ?? "").hostname;
  const isLocal = LOCAL_HOSTS.has(host);

  console.log(`[import-events] target ${target} (${apply ? "apply" : "dry run"})`);

  if (!isLocal) {
    if (!allowRemote) {
      fail("Refusing a non-localhost database; pass --allow-remote to override");
    }
    await confirmRemoteHost(target);
  }

  const { records, rejected } = await readRecords();
  const plan = await buildPlan(records);

  console.log(`[import-events] ${records.length} valid record(s), ${rejected.length} rejected`);
  printPlan(plan);

  for (const item of rejected) {
    console.log(`  rejected  ${item.title}`);
    for (const reason of item.reasons) {
      console.log(`              ${reason}`);
    }
  }

  const counts = {
    create: plan.filter((item) => item.action === "create").length,
    update: plan.filter((item) => item.action === "update").length,
    unchanged: plan.filter((item) => item.action === "unchanged").length,
    skip: plan.filter((item) => item.action === "skip").length,
    rejected: rejected.length,
  };

  if (!apply) {
    console.log(
      `[import-events] dry run: ${counts.create} create, ${counts.update} update, ` +
        `${counts.unchanged} unchanged, ${counts.skip} skipped, ${counts.rejected} rejected`,
    );
    return;
  }

  const writable = plan.filter((item) => item.action === "create" || item.action === "update");

  if (writable.length === 0) {
    console.log("[import-events] nothing to write");
    return;
  }

  await prisma.$transaction(
    async (tx) => {
      for (const item of writable) {
        const organizerId = await resolveOrganizerId(tx, item.record.organizerUnit);

        if (item.action === "create") {
          await tx.event.create({ data: { ...item.row, organizerId } });
        } else if (item.eventId !== undefined) {
          await tx.event.update({
            where: { id: item.eventId },
            data: { ...item.row, organizerId },
          });
        }
      }
    },
    { timeout: TRANSACTION_TIMEOUT_MS },
  );

  console.log(
    `[import-events] applied: ${counts.create} created, ${counts.update} updated, ` +
      `${counts.unchanged} unchanged, ${counts.skip} skipped, ${counts.rejected} rejected`,
  );
}

main()
  .catch((error) => {
    console.error("[import-events] failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

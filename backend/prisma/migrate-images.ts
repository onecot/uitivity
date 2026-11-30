/**
 * Copies event covers and club/department logos that still point at an external
 * URL (or a file in `frontend/public`) into the Vercel Blob store, then rewrites
 * the column to the blob URL.
 *
 * Safety:
 *   - dry run by default; `--apply` writes;
 *   - skips anything already on `*.blob.vercel-storage.com`;
 *   - one row at a time, 15s timeout, 5 MB cap, image types only;
 *   - a failed download only reports the row, it never clears the column;
 *   - remote databases need `MIGRATE_ALLOW_REMOTE=yes` as well as `--apply`.
 *
 * Run: npm run db:migrate-images            (dry run)
 *      npm run db:migrate-images -- --apply (write)
 */
import "dotenv/config";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { put } from "@vercel/blob";
import { PrismaClient } from "../generated/prisma/client.ts";

const BACKEND_DIR = join(dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC_DIR = join(BACKEND_DIR, "..", "frontend", "public");
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);
const BLOB_HOST = ".blob.vercel-storage.com";
const TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
const MAX_BYTES = 5 * 1024 * 1024;

/**
 * A dedicated client: the API's adapter keeps a 1s connect timeout for the
 * health probe, which is too tight for a managed MySQL reached over the
 * internet. TLS is taken from DATABASE_SSL_CA when the host requires it.
 */
const databaseUrl = new URL(process.env.DATABASE_URL ?? "");
const caValue = process.env.DATABASE_SSL_CA;
const ssl = caValue
  ? {
      ca: caValue.includes("BEGIN CERTIFICATE")
        ? caValue
        : readFileSync(caValue, "utf8").toString(),
      rejectUnauthorized: true,
    }
  : undefined;
const prisma = new PrismaClient({
  adapter: new PrismaMariaDb({
    host: databaseUrl.hostname,
    port: Number(databaseUrl.port || 3306),
    user: decodeURIComponent(databaseUrl.username),
    password: decodeURIComponent(databaseUrl.password),
    database: databaseUrl.pathname.replace(/^\//, ""),
    connectionLimit: 2,
    connectTimeout: 15_000,
    acquireTimeout: 15_000,
    ...(ssl ? { ssl } : {}),
  }),
});

const apply = new Set(process.argv.slice(2)).has("--apply");

type Item = { kind: "event" | "club" | "department"; id: number; label: string; url: string };
type Result = { item: Item; status: "skip" | "create" | "updated" | "failed"; detail?: string };

function describeTarget(rawUrl: string | undefined): string {
  if (!rawUrl) throw new Error("DATABASE_URL is required");
  const url = new URL(rawUrl);
  return `${url.hostname}:${url.port || "3306"}/${url.pathname.replace(/^\//, "")}`;
}

function slug(value: string): string {
  return (
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/gi, "d")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "image"
  );
}

async function download(url: string): Promise<{ body: Buffer; type: string }> {
  if (url.startsWith("/")) {
    const file = join(PUBLIC_DIR, url.replace(/^\//, ""));
    const type = url.endsWith(".png")
      ? "image/png"
      : url.endsWith(".webp")
        ? "image/webp"
        : "image/jpeg";
    return { body: await readFile(file), type };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetch(url, { signal: controller.signal, redirect: "follow" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const type = (response.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    if (!TYPES[type]) throw new Error(`unsupported type ${type || "unknown"}`);
    const body = Buffer.from(await response.arrayBuffer());
    return { body, type };
  } finally {
    clearTimeout(timer);
  }
}

async function main(): Promise<void> {
  const rawUrl = process.env.DATABASE_URL;
  const target = describeTarget(rawUrl);
  const host = new URL(rawUrl ?? "").hostname;

  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    throw new Error("BLOB_READ_WRITE_TOKEN is required");
  }
  if (!LOCAL_HOSTS.has(host) && apply && process.env.MIGRATE_ALLOW_REMOTE !== "yes") {
    throw new Error(`remote host ${host}: set MIGRATE_ALLOW_REMOTE=yes and pass --apply to write`);
  }
  if (!LOCAL_HOSTS.has(host) && !apply) {
    console.log("[migrate-images] remote dry run: reads only, nothing will be written");
  }

  console.log(`[migrate-images] target ${target} (${apply ? "apply" : "dry run"})`);

  const [events, clubs, departments] = await Promise.all([
    prisma.event.findMany({
      where: { coverUrl: { not: null } },
      select: { id: true, name: true, coverUrl: true },
    }),
    prisma.club.findMany({ where: { logoUrl: { not: null } }, select: { id: true, name: true, logoUrl: true } }),
    prisma.department.findMany({
      where: { logoUrl: { not: null } },
      select: { id: true, name: true, logoUrl: true },
    }),
  ]);

  const items: Item[] = [
    ...events.map((row) => ({ kind: "event" as const, id: row.id, label: row.name, url: row.coverUrl ?? "" })),
    ...clubs.map((row) => ({ kind: "club" as const, id: row.id, label: row.name, url: row.logoUrl ?? "" })),
    ...departments.map((row) => ({
      kind: "department" as const,
      id: row.id,
      label: row.name,
      url: row.logoUrl ?? "",
    })),
  ];

  const results: Result[] = [];

  for (const item of items) {
    if (!item.url) continue;

    if (item.url.includes(BLOB_HOST)) {
      results.push({ item, status: "skip", detail: "already on blob" });
      continue;
    }

    try {
      const { body, type } = await download(item.url);
      if (body.length > MAX_BYTES) {
        throw new Error(`too large (${Math.round(body.length / 1024)} KB)`);
      }

      const prefix = item.kind === "event" ? "covers" : "logos";
      const year = new Date().getFullYear();
      const pathname = `${prefix}/${year}/${item.kind}-${item.id}-${slug(item.label)}.${TYPES[type]}`;

      if (!apply) {
        results.push({ item, status: "create", detail: pathname });
        continue;
      }

      const blob = await put(pathname, body, {
        access: "public",
        addRandomSuffix: true,
        contentType: type,
      });

      if (item.kind === "event") {
        await prisma.event.update({ where: { id: item.id }, data: { coverUrl: blob.url } });
      } else if (item.kind === "club") {
        await prisma.club.update({ where: { id: item.id }, data: { logoUrl: blob.url } });
      } else {
        await prisma.department.update({ where: { id: item.id }, data: { logoUrl: blob.url } });
      }

      results.push({ item, status: "updated", detail: blob.url });
    } catch (error) {
      results.push({
        item,
        status: "failed",
        detail: error instanceof Error ? error.message : String(error),
      });
    }
  }

  for (const result of results) {
    console.log(
      `  ${result.status.padEnd(7)} ${result.item.kind}#${result.item.id} ${result.item.label.slice(0, 40)}` +
        (result.detail ? ` (${result.detail})` : ""),
    );
  }

  const count = (status: Result["status"]) => results.filter((r) => r.status === status).length;
  console.log(
    `[migrate-images] ${items.length} images: ${count("updated")} updated, ${count("create")} to copy, ` +
      `${count("skip")} skipped, ${count("failed")} failed`,
  );

  if (!apply) {
    console.log("[migrate-images] dry run only; pass --apply to write");
  }
}

main()
  .catch((error: unknown) => {
    console.error("[migrate-images] failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

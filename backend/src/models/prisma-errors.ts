import { Prisma } from "../../generated/prisma/client.ts";

/**
 * Detects a unique-index violation for the given column names.
 *
 * Prisma 7 talks to MySQL through a driver adapter, which reports the violated
 * index differently from the classic client: `meta.target` can be absent and the
 * index name arrives under
 * `meta.driverAdapterError.cause.constraint.index`. Checking only `meta.target`
 * silently turns a duplicate into a 500, so inspect the whole metadata object.
 */
export function isUniqueConstraintError(error: unknown, ...columns: string[]): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") {
    return false;
  }

  const metadata = JSON.stringify(error.meta ?? {}).toLowerCase();
  return columns.some((column) => metadata.includes(column.toLowerCase()));
}

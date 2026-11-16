import type { RequestHandler } from "express";
import { isDatabaseReachable } from "../config/prisma.ts";

/**
 * GET /api/v1/health
 *
 * Liveness of the process plus a best-effort database probe. Always answers
 * 200: the API itself is up even when MySQL is not, and the `db` field says
 * which part is degraded. Readiness gating (503) is intentionally out of scope
 * for this skeleton.
 */
export const getHealth: RequestHandler = async (_req, res) => {
  const databaseReachable = await isDatabaseReachable();

  res.status(200).json({
    data: {
      ok: true,
      db: databaseReachable ? "up" : "down",
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  });
};

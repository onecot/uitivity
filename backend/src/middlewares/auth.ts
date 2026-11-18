import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { z } from "zod";
import type { Role } from "../../generated/prisma/client.ts";
import { JWT_ALGORITHM } from "../config/auth.ts";
import { env } from "../config/env.ts";
import { ApiError } from "./error-handler.ts";

const claimsSchema = z.object({
  id: z.number().int().positive(),
  role: z.enum(["STUDENT", "STAFF", "ADMIN"]),
});

const unauthenticated = () =>
  new ApiError(401, "UNAUTHENTICATED", "Authentication is required");

function readBearerToken(header: string | undefined): string {
  const match = /^Bearer ([^\s]+)$/i.exec(header?.trim() ?? "");
  if (!match?.[1]) {
    throw unauthenticated();
  }
  return match[1];
}

/**
 * Verifies the Bearer JWT and attaches only validated `{ id, role }` claims.
 * The role is deliberately trusted from the signed token; no per-request DB
 * lookup is made. Missing, malformed, invalid, or expired tokens are 401.
 */
export const authenticate: RequestHandler = (req, _res, next) => {
  try {
    const token = readBearerToken(req.get("authorization"));
    const decoded = jwt.verify(token, env.JWT_SECRET, {
      algorithms: [JWT_ALGORITHM],
    });
    const claims = claimsSchema.safeParse(decoded);

    if (!claims.success) {
      throw unauthenticated();
    }

    req.auth = claims.data;
    next();
  } catch (error) {
    if (error instanceof ApiError) {
      next(error);
      return;
    }
    if (error instanceof jwt.TokenExpiredError) {
      next(new ApiError(401, "TOKEN_EXPIRED", "Access token has expired"));
      return;
    }
    if (error instanceof jwt.JsonWebTokenError) {
      next(new ApiError(401, "UNAUTHENTICATED", "Invalid access token"));
      return;
    }
    next(error);
  }
};

/**
 * Public route variant: a valid Bearer token attaches `req.auth`, while a
 * missing or bad one is simply treated as anonymous. This exists so public
 * reads can still return a `viewer` block instead of always reporting null.
 */
export const optionalAuthenticate: RequestHandler = (req, _res, next) => {
  const header = req.get("authorization");
  if (!header) {
    next();
    return;
  }

  try {
    const token = readBearerToken(header);
    const decoded = jwt.verify(token, env.JWT_SECRET, {
      algorithms: [JWT_ALGORITHM],
    });
    const claims = claimsSchema.safeParse(decoded);
    if (claims.success) {
      req.auth = claims.data;
    }
  } catch {
    // Deliberately ignored: the route is public, so bad credentials mean
    // "anonymous", not "reject the request".
  }

  next();
};

/**
 * Authorization guard. Must run after `authenticate`; it fails closed with 401
 * if no authenticated claims are present, and returns 403 when the signed role
 * is not allowed.
 */
export function requireRole(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.auth) {
      next(unauthenticated());
      return;
    }
    if (!roles.includes(req.auth.role)) {
      next(new ApiError(403, "FORBIDDEN", "You do not have permission for this action"));
      return;
    }
    next();
  };
}

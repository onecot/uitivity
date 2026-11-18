import type { RequestHandler } from "express";
import { env } from "../config/env.ts";

const ALLOWED_METHODS = "GET,POST,PATCH,DELETE,OPTIONS";
const ALLOWED_HEADERS = "Content-Type, Authorization";

/**
 * Minimal exact-origin CORS for the separate Vercel frontend. When
 * CORS_ORIGIN is unset (local development), the Vite proxy keeps requests
 * same-origin and this middleware does nothing.
 */
export const corsMiddleware: RequestHandler = (req, res, next) => {
  const allowedOrigin = env.CORS_ORIGIN;
  if (!allowedOrigin) {
    next();
    return;
  }

  const requestOrigin = req.get("origin");
  const originAllowed = requestOrigin === allowedOrigin;

  res.vary("Origin");
  if (originAllowed) {
    res.setHeader("Access-Control-Allow-Origin", allowedOrigin);
    res.setHeader("Access-Control-Allow-Methods", ALLOWED_METHODS);
    res.setHeader("Access-Control-Allow-Headers", ALLOWED_HEADERS);
    res.setHeader("Access-Control-Max-Age", "600");
  }

  if (req.method === "OPTIONS") {
    res.status(originAllowed ? 204 : 403).end();
    return;
  }

  next();
};

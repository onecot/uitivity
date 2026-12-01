import { Router } from "express";
import { subscribeRealtimeClient } from "../lib/realtime.ts";
import { authenticate } from "../middlewares/auth.ts";

export const realtimeRouter = Router();

/**
 * Authenticated SSE stream for live check-in updates. Uses standard Bearer auth
 * (consumed via fetch ReadableStream on the client so JWT never appears in URLs).
 */
realtimeRouter.get("/stream", authenticate, (req, res) => {
  const actor = req.auth!;

  res.status(200);
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();

  const unsubscribe = subscribeRealtimeClient({
    res,
    userId: actor.id,
    role: actor.role,
  });

  req.on("close", () => {
    unsubscribe();
  });
});

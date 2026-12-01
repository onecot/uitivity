import type { Response } from "express";
import type { Role } from "../../generated/prisma/client.ts";
import type { OrganizerRecord } from "../models/organizer.model.ts";
import { canManageEvent } from "../services/event.service.ts";

export type CheckInRealtimePayload = {
  registrationId: number;
  eventId: number;
  eventName: string;
  userId: number;
  attendeeName: string;
  checkedInAt: string;
  pointsAwarded: number;
};

type RealtimeClient = {
  res: Response;
  userId: number;
  role: Role;
};

const clients = new Set<RealtimeClient>();
const HEARTBEAT_MS = 25_000;

let heartbeatTimer: ReturnType<typeof setInterval> | null = null;

function ensureHeartbeat(): void {
  if (heartbeatTimer || clients.size === 0) {
    return;
  }
  heartbeatTimer = setInterval(() => {
    for (const client of clients) {
      if (client.res.writableEnded) {
        clients.delete(client);
        continue;
      }
      client.res.write(": ping\n\n");
    }
    if (clients.size === 0 && heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
  }, HEARTBEAT_MS);
  // Let Node/Jest exit cleanly even if a test leaves an open stream.
  heartbeatTimer.unref();
}

export function subscribeRealtimeClient(client: RealtimeClient): () => void {
  clients.add(client);
  ensureHeartbeat();
  client.res.write(": connected\n\n");

  return () => {
    clients.delete(client);
    if (clients.size === 0 && heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
  };
}

/**
 * Broadcasts a committed check-in to the ticket holder and to any connected
 * manager/staff/admin authorized for that event.
 */
export async function publishCheckIn(
  payload: CheckInRealtimePayload,
  organizer: OrganizerRecord,
): Promise<void> {
  if (clients.size === 0) {
    return;
  }

  const frame = `event: check-in\ndata: ${JSON.stringify(payload)}\n\n`;

  await Promise.all(
    [...clients].map(async (client) => {
      if (client.res.writableEnded) {
        clients.delete(client);
        return;
      }
      try {
        const isOwner = client.userId === payload.userId;
        const isManager =
          !isOwner &&
          (await canManageEvent(
            { id: payload.eventId, organizer },
            { id: client.userId, role: client.role },
          ));

        if (isOwner || isManager) {
          client.res.write(frame);
        }
      } catch {
        // Ignore transient write/auth lookup errors on disconnected clients.
      }
    }),
  );
}

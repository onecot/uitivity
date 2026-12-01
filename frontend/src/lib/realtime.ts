import { getStoredToken } from "./api.ts";

const CONFIGURED_API_BASE_URL = import.meta.env.VITE_API_BASE_URL?.trim();
const API_BASE_URL = (CONFIGURED_API_BASE_URL ? CONFIGURED_API_BASE_URL : "/api/v1").replace(
  /\/$/,
  "",
);

export type CheckInRealtimePayload = {
  registrationId: number;
  eventId: number;
  eventName: string;
  userId: number;
  attendeeName: string;
  checkedInAt: string;
  pointsAwarded: number;
};

/**
 * Opens an authenticated SSE stream to `/realtime/stream` via `fetch` so the
 * bearer token stays in the Authorization header. Reconnects automatically on
 * transient network drops until the caller runs the returned cleanup function.
 */
export function subscribeCheckIn(
  onCheckIn: (payload: CheckInRealtimePayload) => void,
): () => void {
  const controller = new AbortController();
  let stopped = false;
  let retryDelayMs = 1_500;

  async function connect() {
    while (!stopped) {
      const token = getStoredToken();
      if (!token) {
        return;
      }

      try {
        const response = await fetch(`${API_BASE_URL}/realtime/stream`, {
          headers: {
            Accept: "text/event-stream",
            Authorization: `Bearer ${token}`,
          },
          signal: controller.signal,
        });

        if (response.status === 401 || response.status === 403 || !response.body) {
          return;
        }
        if (!response.ok) {
          throw new Error(`SSE HTTP ${response.status}`);
        }

        retryDelayMs = 1_500;
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (!stopped) {
          const { done, value } = await reader.read();
          if (done) {
            break;
          }
          buffer += decoder.decode(value, { stream: true });

          let boundary = buffer.indexOf("\n\n");
          while (boundary !== -1) {
            const rawFrame = buffer.slice(0, boundary);
            buffer = buffer.slice(boundary + 2);
            boundary = buffer.indexOf("\n\n");

            let eventName = "message";
            const dataLines: string[] = [];
            for (const line of rawFrame.split(/\r?\n/)) {
              if (!line || line.startsWith(":")) {
                continue;
              }
              if (line.startsWith("event:")) {
                eventName = line.slice(6).trim();
              } else if (line.startsWith("data:")) {
                dataLines.push(line.slice(5).trim());
              }
            }

            if (eventName === "check-in" && dataLines.length > 0) {
              try {
                const payload = JSON.parse(dataLines.join("\n")) as CheckInRealtimePayload;
                onCheckIn(payload);
              } catch {
                // Ignore malformed SSE payload.
              }
            }
          }
        }
      } catch (error) {
        if (stopped || (error instanceof DOMException && error.name === "AbortError")) {
          return;
        }
      }

      if (stopped) {
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
      retryDelayMs = Math.min(retryDelayMs * 2, 10_000);
    }
  }

  void connect();

  return () => {
    stopped = true;
    controller.abort();
  };
}

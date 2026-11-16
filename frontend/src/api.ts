export type HealthPayload = {
  ok: boolean;
  db: "up" | "down";
  uptimeSeconds: number;
  timestamp: string;
};

type HealthResponse = {
  data?: HealthPayload;
  error?: { code?: string; message?: string };
};

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "/api/v1";

/**
 * Calls GET /api/v1/health. Every later endpoint goes through the same
 * envelope unwrapping: `{ data }` on success, `{ error }` on failure.
 */
export async function fetchHealth(): Promise<HealthPayload> {
  const response = await fetch(`${API_BASE_URL}/health`);
  const body = (await response.json().catch(() => ({}))) as HealthResponse;

  if (!response.ok) {
    throw new Error(body.error?.message ?? `Health check failed with status ${response.status}`);
  }

  if (!body.data) {
    throw new Error("Unexpected response shape from the health endpoint");
  }

  return body.data;
}

import type { UploadPurpose, UploadResponse } from "../types/api.ts";

const CONFIGURED_API_BASE_URL = import.meta.env.VITE_API_BASE_URL?.trim();
const API_BASE_URL = (CONFIGURED_API_BASE_URL ? CONFIGURED_API_BASE_URL : "/api/v1").replace(
  /\/$/,
  "",
);

const TOKEN_STORAGE_KEY = "uitivity.accessToken";

/** Fired when the API rejects a stored token, so AuthContext can sign out. */
export const AUTH_EXPIRED_EVENT = "uitivity:auth-expired";

/**
 * Fired while a request is taking unusually long (a sleeping Render instance).
 * The detail is `{ active: boolean }`; `SlowServerNotice` listens for it.
 */
export const API_SLOW_EVENT = "uitivity:api-slow";

const SLOW_REQUEST_MS = 3_500;
const RETRY_DELAY_MS = 800;
const RETRYABLE_STATUSES = new Set([502, 503, 504]);

type ApiEnvelope = {
  data?: unknown;
  meta?: unknown;
  error?: { code?: string; message?: string; details?: unknown };
};

/**
 * One error shape for the whole app. `code` is the backend code
 * (`ALREADY_REGISTERED`, `TOKEN_EXPIRED`, ...); `status` is the HTTP status and
 * `0` means the request never reached the server.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function storeToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Private mode can block storage; the session still works in memory.
  }
}

function announceSlow(active: boolean): void {
  window.dispatchEvent(new CustomEvent(API_SLOW_EVENT, { detail: { active } }));
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  /** Raw body (an image upload): sent as-is with its own Content-Type. */
  rawBody?: { body: BodyInit; contentType: string };
  signal?: AbortSignal;
};

/**
 * Fetches `API_BASE_URL + path`, attaches the stored Bearer token, and leaves
 * the envelope to the caller (`data`, `meta`).
 *
 * A sleeping Render instance can take tens of seconds. After 3.5 s the wrapper
 * emits `API_SLOW_EVENT` so the layout can show "starting the server", and a
 * failed GET is retried once (reads are safe; writes are not retried so a
 * double click can never create two registrations).
 *
 * A 401 that says the token is invalid or expired clears the session and emits
 * `AUTH_EXPIRED_EVENT`. Other 401s (a wrong password on the password form) are
 * ordinary errors and must not sign the user out.
 */
export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = options.method ?? "GET";
  const token = getStoredToken();
  const headers: Record<string, string> = { Accept: "application/json" };

  if (options.rawBody) {
    headers["Content-Type"] = options.rawBody.contentType;
  } else if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let slow = false;
  const slowTimer = window.setTimeout(() => {
    slow = true;
    announceSlow(true);
  }, SLOW_REQUEST_MS);

  try {
    const attempts = method === "GET" ? 2 : 1;
    let response: Response | null = null;

    for (let attempt = 0; attempt < attempts; attempt += 1) {
      try {
        const candidate = await fetch(`${API_BASE_URL}${path}`, {
          method,
          headers,
          body: options.rawBody
            ? options.rawBody.body
            : options.body === undefined
              ? undefined
              : JSON.stringify(options.body),
          signal: options.signal,
        });

        // A cold proxy or instance answers 502/503/504 before it is ready.
        if (attempt + 1 < attempts && RETRYABLE_STATUSES.has(candidate.status)) {
          await delay(RETRY_DELAY_MS);
          continue;
        }

        response = candidate;
        break;
      } catch (error) {
        if (isAbort(error) || options.signal?.aborted) {
          throw error;
        }
        if (attempt + 1 < attempts) {
          await delay(RETRY_DELAY_MS);
          continue;
        }
        throw new ApiError(0, "NETWORK_ERROR", "Could not reach the API");
      }
    }

    if (!response) {
      throw new ApiError(0, "NETWORK_ERROR", "Could not reach the API");
    }

    const payload = (await response.json().catch(() => null)) as ApiEnvelope | null;

    if (response.status === 204) {
      return undefined as T;
    }

    if (!response.ok) {
      const code = payload?.error?.code ?? "UNKNOWN_ERROR";

      if (
        response.status === 401 &&
        token &&
        (code === "UNAUTHENTICATED" || code === "TOKEN_EXPIRED")
      ) {
        storeToken(null);
        window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
      }

      throw new ApiError(
        response.status,
        code,
        payload?.error?.message ?? "Request failed",
        payload?.error?.details,
      );
    }

    if (!payload) {
      throw new ApiError(response.status, "EMPTY_RESPONSE", "The API returned no body");
    }

    return payload as T;
  } finally {
    window.clearTimeout(slowTimer);
    if (slow) {
      announceSlow(false);
    }
  }
}

/**
 * Sends the file as a raw body to `POST /uploads` and returns the stored image.
 * `api()` is reused so the token, the 401 sign-out and the slow-server notice
 * behave exactly like every other call.
 */
export async function uploadImage(
  file: File,
  purpose: UploadPurpose = "covers",
): Promise<UploadResponse> {
  const query = new URLSearchParams({ purpose, filename: file.name });
  const envelope = await api<{ data: UploadResponse }>(`/uploads?${query.toString()}`, {
    method: "POST",
    rawBody: { body: file, contentType: file.type },
  });

  return envelope.data;
}

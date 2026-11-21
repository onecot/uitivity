const CONFIGURED_API_BASE_URL = import.meta.env.VITE_API_BASE_URL?.trim();
const API_BASE_URL = (CONFIGURED_API_BASE_URL ? CONFIGURED_API_BASE_URL : "/api/v1").replace(
  /\/$/,
  "",
);

const TOKEN_STORAGE_KEY = "uitivity.accessToken";

/** Fired when the API rejects a stored token, so AuthContext can sign out. */
export const AUTH_EXPIRED_EVENT = "uitivity:auth-expired";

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

type RequestOptions = {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
};

/**
 * Fetches `API_BASE_URL + path`, attaches the stored Bearer token, and unwraps
 * nothing: callers read `data` and `meta` from the typed response.
 *
 * A 401 on a request that carried a token clears the session and emits
 * `AUTH_EXPIRED_EVENT`, so an expired token can never keep the UI signed in.
 */
export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = { Accept: "application/json" };

  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }
    throw new ApiError(0, "NETWORK_ERROR", "Could not reach the API");
  }

  const payload = (await response.json().catch(() => null)) as ApiEnvelope | null;

  if (response.status === 204) {
    return undefined as T;
  }

  if (!response.ok) {
    const code = payload?.error?.code ?? "UNKNOWN_ERROR";

    if (response.status === 401 && token) {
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
}

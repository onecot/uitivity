/**
 * Swagger UI is served next to the API root, so `…/api/v1` becomes
 * `…/api/docs/`. The base comes from the same env var as `api.ts`, which means
 * the link follows the deployment without extra configuration.
 */
const API_BASE = (import.meta.env.VITE_API_BASE_URL?.trim() || "/api/v1").replace(/\/$/, "");

export function apiDocsUrl(): string {
  const root = API_BASE.replace(/\/api\/v1$/, "");
  return `${root}/api/docs/`;
}

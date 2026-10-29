import type { ApiErrorPayload, PageMeta } from '../types/api'

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api'
const ACCESS_KEY = 'uitivity.accessToken'
const REFRESH_KEY = 'uitivity.refreshToken'

export class ApiError extends Error {
  status: number
  code: string
  details: unknown[]

  constructor(status: number, code: string, message: string, details: unknown[] = []) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

export const tokens = {
  access: () => localStorage.getItem(ACCESS_KEY),
  refresh: () => localStorage.getItem(REFRESH_KEY),
  set(accessToken: string, refreshToken: string) {
    localStorage.setItem(ACCESS_KEY, accessToken)
    localStorage.setItem(REFRESH_KEY, refreshToken)
  },
  clear() {
    localStorage.removeItem(ACCESS_KEY)
    localStorage.removeItem(REFRESH_KEY)
  },
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  body?: unknown
  auth?: boolean
}

type Envelope<T> = { data: T; meta?: PageMeta }

let refreshInFlight: Promise<boolean> | null = null

async function refreshTokens(): Promise<boolean> {
  const refreshToken = tokens.refresh()
  if (!refreshToken) return false

  const res = await fetch(`${BASE_URL}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  })
  if (!res.ok) {
    tokens.clear()
    return false
  }

  const payload = (await res.json()) as Envelope<{ accessToken: string; refreshToken: string }>
  tokens.set(payload.data.accessToken, payload.data.refreshToken)
  return true
}

async function send(path: string, { method = 'GET', body, auth = true }: RequestOptions) {
  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  const access = tokens.access()
  if (auth && access) headers.Authorization = `Bearer ${access}`

  return fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

async function requestEnvelope<T>(path: string, options: RequestOptions = {}): Promise<Envelope<T>> {
  const auth = options.auth ?? true
  let res = await send(path, options)

  if (res.status === 401 && auth) {
    refreshInFlight ??= refreshTokens().finally(() => {
      refreshInFlight = null
    })
    if (await refreshInFlight) res = await send(path, options)
  }

  const payload = (await res.json().catch(() => null)) as (Envelope<T> & ApiErrorPayload) | null

  if (!res.ok) {
    throw new ApiError(
      res.status,
      payload?.error?.code ?? 'UNKNOWN',
      payload?.error?.message ?? res.statusText,
      payload?.error?.details ?? [],
    )
  }

  return payload as Envelope<T>
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const envelope = await requestEnvelope<T>(path, options)
  return envelope.data
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown, auth = true) => request<T>(path, { method: 'POST', body, auth }),
  patch: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PATCH', body }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),

  async getPage<T>(path: string): Promise<{ items: T[]; meta: PageMeta }> {
    const envelope = await requestEnvelope<T[]>(path)
    return {
      items: envelope.data,
      meta: envelope.meta ?? { page: 1, limit: envelope.data.length, total: envelope.data.length, totalPages: 1 },
    }
  },
}

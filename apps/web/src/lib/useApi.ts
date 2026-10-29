import { useCallback, useEffect, useState } from 'react'
import { api, ApiError } from './api'
import type { PageMeta } from '../types/api'

export function useApi<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<ApiError | null>(null)
  const [loading, setLoading] = useState(path !== null)
  const [nonce, setNonce] = useState(0)

  const reload = useCallback(() => setNonce((n) => n + 1), [])

  useEffect(() => {
    if (!path) return
    let alive = true
    setLoading(true)
    setError(null)

    api
      .get<T>(path)
      .then((result) => {
        if (alive) setData(result)
      })
      .catch((cause: unknown) => {
        if (alive) setError(cause instanceof ApiError ? cause : new ApiError(0, 'UNKNOWN', String(cause)))
      })
      .finally(() => {
        if (alive) setLoading(false)
      })

    return () => {
      alive = false
    }
  }, [path, nonce])

  return { data, error, loading, reload }
}

export function useApiPage<T>(path: string | null) {
  const [items, setItems] = useState<T[]>([])
  const [meta, setMeta] = useState<PageMeta | null>(null)
  const [error, setError] = useState<ApiError | null>(null)
  const [loading, setLoading] = useState(path !== null)
  const [nonce, setNonce] = useState(0)

  const reload = useCallback(() => setNonce((n) => n + 1), [])

  useEffect(() => {
    if (!path) return
    let alive = true
    setLoading(true)
    setError(null)

    api
      .getPage<T>(path)
      .then((result) => {
        if (!alive) return
        setItems(result.items)
        setMeta(result.meta)
      })
      .catch((cause: unknown) => {
        if (alive) setError(cause instanceof ApiError ? cause : new ApiError(0, 'UNKNOWN', String(cause)))
      })
      .finally(() => {
        if (alive) setLoading(false)
      })

    return () => {
      alive = false
    }
  }, [path, nonce])

  return { items, meta, error, loading, reload }
}

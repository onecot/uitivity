import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useApiPage } from '../lib/useApi'
import { Card } from '../components/ui/Card'
import { PageSpinner } from '../components/ui/Spinner'
import { EmptyState } from '../components/ui/EmptyState'
import type { ClubSummary } from '../types/api'

export function ClubsPage() {
  const [search, setSearch] = useState('')
  const [applied, setApplied] = useState('')

  const { items, loading, error } = useApiPage<ClubSummary>(
    `/clubs?search=${encodeURIComponent(applied)}`,
  )

  const handleSearch = (event: FormEvent) => {
    event.preventDefault()
    setApplied(search.trim())
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Câu lạc bộ</h1>
          <p className="text-sm text-slate-500">Tìm CLB phù hợp và gửi yêu cầu tham gia.</p>
        </div>

        <form onSubmit={handleSearch} className="flex gap-2">
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Tìm theo tên CLB…"
            className="w-56 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-slate-900/20"
          />
          <button
            type="submit"
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
          >
            Tìm
          </button>
        </form>
      </div>

      {loading ? <PageSpinner /> : null}

      {error ? (
        <p className="text-sm text-red-600">Không tải được danh sách CLB: {error.message}</p>
      ) : null}

      {!loading && !error && items.length === 0 ? (
        <EmptyState title="Không tìm thấy CLB" description="Thử từ khóa khác." />
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((club) => (
          <Link key={club.id} to={`/clubs/${club.id}`} className="group">
            <Card className="h-full transition group-hover:border-slate-400">
              <div className="flex size-12 items-center justify-center rounded-lg bg-slate-100 text-lg font-semibold text-slate-500">
                {club.name.slice(0, 1)}
              </div>
              <h2 className="mt-3 font-semibold group-hover:underline">{club.name}</h2>
              <p className="mt-1 line-clamp-2 text-sm text-slate-500">{club.description}</p>
              <p className="mt-3 text-sm text-slate-600">{club.memberCount} thành viên</p>
            </Card>
          </Link>
        ))}
      </div>
    </section>
  )
}

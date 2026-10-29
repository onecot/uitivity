import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useApiPage } from '../lib/useApi'
import { formatTimeRange } from '../lib/format'
import { Badge } from '../components/ui/Badge'
import { Card } from '../components/ui/Card'
import { EmptyState } from '../components/ui/EmptyState'
import { PageSpinner } from '../components/ui/Spinner'
import { EVENT_STATUS_LABEL } from '../types/labels'
import type { EventStatus, EventSummary } from '../types/api'

const filters: { value: EventStatus | 'ALL'; label: string }[] = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'PUBLISHED', label: 'Đang mở' },
  { value: 'ONGOING', label: 'Đang diễn ra' },
  { value: 'ENDED', label: 'Đã kết thúc' },
]

export function EventsPage() {
  const [status, setStatus] = useState<EventStatus | 'ALL'>('ALL')
  const query = status === 'ALL' ? '' : `&status=${status}`
  const { items, loading, error } = useApiPage<EventSummary>(`/events?sort=startTime:asc${query}`)

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Sự kiện</h1>
        <p className="text-sm text-slate-500">Đăng ký tham gia và nhận vé QR.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {filters.map((filter) => (
          <button
            key={filter.value}
            type="button"
            onClick={() => setStatus(filter.value)}
            className={`rounded-full px-3 py-1.5 text-sm transition ${
              status === filter.value
                ? 'bg-slate-900 text-white'
                : 'border border-slate-300 bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            {filter.label}
          </button>
        ))}
      </div>

      {loading ? <PageSpinner /> : null}
      {error ? <p className="text-sm text-red-600">Không tải được sự kiện: {error.message}</p> : null}
      {!loading && !error && items.length === 0 ? <EmptyState title="Chưa có sự kiện nào" /> : null}

      <div className="grid gap-4 md:grid-cols-2">
        {items.map((event) => (
          <Link key={event.id} to={`/events/${event.id}`} className="group">
            <Card className="h-full transition group-hover:border-slate-400">
              <div className="flex items-center justify-between gap-2">
                <Badge tone={event.status === 'PUBLISHED' ? 'success' : 'neutral'}>
                  {EVENT_STATUS_LABEL[event.status]}
                </Badge>
                <span className="text-xs text-slate-500">+{event.trainingPoints} điểm</span>
              </div>

              <h2 className="mt-3 font-semibold group-hover:underline">{event.name}</h2>
              <p className="mt-1 text-sm text-slate-500">{formatTimeRange(event.startTime, event.endTime)}</p>
              <p className="text-sm text-slate-500">
                {event.location} · {event.organizer.name}
              </p>

              <div className="mt-3 flex items-center justify-between text-sm">
                <span className="text-slate-600">
                  {event.registeredCount}/{event.capacity} chỗ
                </span>
                {event.isFull ? <Badge tone="danger">Đã đầy</Badge> : <Badge tone="info">Còn chỗ</Badge>}
              </div>
            </Card>
          </Link>
        ))}
      </div>
    </section>
  )
}

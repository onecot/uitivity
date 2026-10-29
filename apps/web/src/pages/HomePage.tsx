import { Link } from 'react-router-dom'
import { useApiPage } from '../lib/useApi'
import { formatTimeRange } from '../lib/format'
import { Badge } from '../components/ui/Badge'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { EVENT_STATUS_LABEL } from '../types/labels'
import type { ClubSummary, EventSummary } from '../types/api'

export function HomePage() {
  const events = useApiPage<EventSummary>('/events?status=PUBLISHED&limit=4&sort=startTime:asc')
  const clubs = useApiPage<ClubSummary>('/clubs?limit=6')

  return (
    <div className="space-y-10">
      <section className="rounded-2xl bg-slate-900 px-6 py-12 text-white">
        <h1 className="max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">
          Mọi hoạt động của UIT, gom về một chỗ.
        </h1>
        <p className="mt-3 max-w-xl text-slate-300">
          Tìm CLB, đăng ký sự kiện, nhận vé QR và theo dõi điểm rèn luyện — không còn Google Form rải rác.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/events">
            <Button>Xem sự kiện</Button>
          </Link>
          <Link to="/clubs">
            <Button variant="secondary">Khám phá CLB</Button>
          </Link>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-end justify-between">
          <h2 className="text-xl font-semibold tracking-tight">Sự kiện sắp tới</h2>
          <Link to="/events" className="text-sm text-slate-600 hover:underline">
            Xem tất cả
          </Link>
        </div>

        {events.loading ? <p className="text-sm text-slate-500">Đang tải…</p> : null}

        <div className="grid gap-4 md:grid-cols-2">
          {events.items.map((event) => (
            <Link key={event.id} to={`/events/${event.id}`}>
              <Card className="h-full transition hover:border-slate-400">
                <div className="flex items-center justify-between">
                  <Badge tone="success">{EVENT_STATUS_LABEL[event.status]}</Badge>
                  <span className="text-xs text-slate-500">+{event.trainingPoints} điểm</span>
                </div>
                <h3 className="mt-3 font-semibold">{event.name}</h3>
                <p className="text-sm text-slate-500">
                  {formatTimeRange(event.startTime, event.endTime)}
                </p>
                <p className="text-sm text-slate-500">
                  {event.location} · {event.organizer.name}
                </p>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-end justify-between">
          <h2 className="text-xl font-semibold tracking-tight">Câu lạc bộ</h2>
          <Link to="/clubs" className="text-sm text-slate-600 hover:underline">
            Xem tất cả
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {clubs.items.map((club) => (
            <Link key={club.id} to={`/clubs/${club.id}`}>
              <Card className="h-full transition hover:border-slate-400">
                <h3 className="font-semibold">{club.name}</h3>
                <p className="mt-1 line-clamp-2 text-sm text-slate-500">{club.description}</p>
                <p className="mt-3 text-sm text-slate-600">{club.memberCount} thành viên</p>
              </Card>
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}

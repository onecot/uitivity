import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { api, ApiError } from '../lib/api'
import { useApi } from '../lib/useApi'
import { useAuth } from '../providers/AuthProvider'
import { formatDateTime, formatTimeRange } from '../lib/format'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { PageSpinner } from '../components/ui/Spinner'
import { EVENT_STATUS_LABEL, REGISTRATION_STATUS_LABEL } from '../types/labels'
import type { EventDetail } from '../types/api'

interface Conflict {
  eventId: number
  name: string
  startTime: string
  endTime: string
}

export function EventDetailPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const { data: event, loading, error, reload } = useApi<EventDetail>(`/events/${id}`)

  const [registerError, setRegisterError] = useState<string | null>(null)
  const [conflicts, setConflicts] = useState<Conflict[] | null>(null)
  const [pending, setPending] = useState(false)

  const register = async (force = false) => {
    setRegisterError(null)
    setPending(true)
    try {
      await api.post(`/events/${id}/registrations`, force ? { force: true } : undefined)
      setConflicts(null)
      reload()
    } catch (cause) {
      if (cause instanceof ApiError && cause.code === 'SCHEDULE_CONFLICT') {
        setConflicts(cause.details as Conflict[])
      } else {
        setRegisterError(cause instanceof ApiError ? cause.message : 'Không đăng ký được')
      }
    } finally {
      setPending(false)
    }
  }

  if (loading) return <PageSpinner />
  if (error) return <p className="text-sm text-red-600">Không tải được sự kiện: {error.message}</p>
  if (!event) return null

  const registration = event.viewer.myRegistration

  return (
    <section className="space-y-6">
      <Card>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={event.status === 'PUBLISHED' ? 'success' : 'neutral'}>
            {EVENT_STATUS_LABEL[event.status]}
          </Badge>
          {event.isFull ? <Badge tone="danger">Đã đầy</Badge> : null}
          <span className="text-xs text-slate-500">+{event.trainingPoints} điểm rèn luyện</span>
        </div>

        <h1 className="mt-3 text-2xl font-semibold tracking-tight">{event.name}</h1>
        <p className="mt-1 text-sm text-slate-500">
          {formatTimeRange(event.startTime, event.endTime)} · {event.location}
        </p>
        <p className="text-sm text-slate-500">Tổ chức bởi {event.organizer.name}</p>

        {event.description ? <p className="mt-4 text-slate-700">{event.description}</p> : null}

        <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-slate-500">Diễn giả</dt>
            <dd className="font-medium">{event.speaker ?? 'Đang cập nhật'}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Hạn đăng ký</dt>
            <dd className="font-medium">{formatDateTime(event.registrationDeadline)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Số chỗ</dt>
            <dd className="font-medium">
              {event.registeredCount}/{event.capacity}
              {event.waitlistCount > 0 ? ` · ${event.waitlistCount} đang chờ` : ''}
            </dd>
          </div>
        </dl>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          {registration ? (
            <Badge tone={registration.status === 'WAITLISTED' ? 'warning' : 'success'}>
              {REGISTRATION_STATUS_LABEL[registration.status]}
            </Badge>
          ) : !user ? (
            <p className="text-sm text-slate-500">Đăng nhập để đăng ký sự kiện.</p>
          ) : event.viewer.canRegister ? (
            <Button onClick={() => register()} disabled={pending}>
              {pending ? 'Đang đăng ký…' : event.isFull ? 'Tham gia danh sách chờ' : 'Đăng ký'}
            </Button>
          ) : (
            <Button disabled>Đã đóng đăng ký</Button>
          )}
        </div>

        {registerError ? <p className="mt-3 text-sm text-red-600">{registerError}</p> : null}

        {conflicts ? (
          <div className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm">
            <p className="font-medium text-amber-900">Trùng giờ với sự kiện đã đăng ký</p>
            <ul className="mt-2 space-y-1 text-amber-800">
              {conflicts.map((conflict) => (
                <li key={conflict.eventId}>
                  {conflict.name} · {formatTimeRange(conflict.startTime, conflict.endTime)}
                </li>
              ))}
            </ul>
            <div className="mt-3 flex gap-2">
              <Button variant="secondary" onClick={() => setConflicts(null)}>
                Hủy
              </Button>
              <Button onClick={() => register(true)} disabled={pending}>
                Vẫn đăng ký
              </Button>
            </div>
          </div>
        ) : null}
      </Card>
    </section>
  )
}

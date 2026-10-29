import { QRCodeSVG } from 'qrcode.react'
import { useApi } from '../lib/useApi'
import { formatDateTime } from '../lib/format'
import { Badge } from '../components/ui/Badge'
import { Card } from '../components/ui/Card'
import { EmptyState } from '../components/ui/EmptyState'
import { PageSpinner } from '../components/ui/Spinner'
import { REGISTRATION_STATUS_LABEL } from '../types/labels'
import type { Registration } from '../types/api'

export function MyTicketsPage() {
  const { data, loading, error } = useApi<Registration[]>('/me/registrations?scope=upcoming')

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Vé của tôi</h1>
        <p className="text-sm text-slate-500">Đưa mã QR này cho ban tổ chức khi check-in.</p>
      </div>

      {loading ? <PageSpinner /> : null}
      {error ? <p className="text-sm text-red-600">Không tải được vé: {error.message}</p> : null}
      {!loading && !error && !data?.length ? (
        <EmptyState title="Bạn chưa đăng ký sự kiện nào" description="Xem danh sách sự kiện để đăng ký." />
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        {data?.map((ticket) => (
          <Card key={ticket.id}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-semibold">{ticket.event.name}</h2>
                <p className="text-sm text-slate-500">
                  {formatDateTime(ticket.event.startTime)} · {ticket.event.location}
                </p>
                <p className="text-sm text-slate-500">+{ticket.event.trainingPoints} điểm</p>
              </div>
              <Badge tone={ticket.status === 'WAITLISTED' ? 'warning' : 'success'}>
                {REGISTRATION_STATUS_LABEL[ticket.status]}
              </Badge>
            </div>

            <div className="mt-4">
              {ticket.qrToken ? (
                <div className="inline-block rounded-lg border border-slate-200 bg-white p-3">
                  <QRCodeSVG value={ticket.qrToken} size={128} />
                </div>
              ) : (
                <p className="text-sm text-slate-500">
                  Vé sẽ hiện khi bạn được chuyển từ danh sách chờ sang chính thức.
                </p>
              )}
            </div>
          </Card>
        ))}
      </div>
    </section>
  )
}

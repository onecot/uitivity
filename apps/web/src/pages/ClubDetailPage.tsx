import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { api, ApiError } from '../lib/api'
import { useApi } from '../lib/useApi'
import { useAuth } from '../providers/AuthProvider'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { PageSpinner } from '../components/ui/Spinner'
import { MEMBER_STATUS_LABEL, POSITION_LABEL } from '../types/labels'
import type { ClubDetail } from '../types/api'

export function ClubDetailPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const { data: club, loading, error, reload } = useApi<ClubDetail>(`/clubs/${id}`)

  const [joinError, setJoinError] = useState<string | null>(null)
  const [joining, setJoining] = useState(false)

  const handleJoin = async () => {
    setJoinError(null)
    setJoining(true)
    try {
      await api.post(`/clubs/${id}/join-requests`)
      reload()
    } catch (cause) {
      setJoinError(cause instanceof ApiError ? cause.message : 'Không gửi được yêu cầu')
    } finally {
      setJoining(false)
    }
  }

  if (loading) return <PageSpinner />
  if (error) return <p className="text-sm text-red-600">Không tải được CLB: {error.message}</p>
  if (!club) return null

  const membership = club.viewer.myMembership

  return (
    <section className="space-y-6">
      <Card>
        <div className="flex flex-wrap items-start gap-4">
          <div className="flex size-16 items-center justify-center rounded-xl bg-slate-100 text-2xl font-semibold text-slate-500">
            {club.name.slice(0, 1)}
          </div>
          <div className="flex-1">
            <h1 className="text-2xl font-semibold tracking-tight">{club.name}</h1>
            <p className="mt-1 text-sm text-slate-500">{club.memberCount} thành viên</p>
          </div>

          {membership ? (
            <div className="flex items-center gap-2">
              <Badge tone={membership.status === 'ACTIVE' ? 'success' : 'warning'}>
                {MEMBER_STATUS_LABEL[membership.status]}
              </Badge>
              <Badge tone="info">{POSITION_LABEL[membership.position]}</Badge>
            </div>
          ) : null}
        </div>

        <p className="mt-4 text-slate-700">{club.description}</p>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          {!membership ? (
            user ? (
              <Button onClick={handleJoin} disabled={joining}>
                {joining ? 'Đang gửi…' : 'Xin gia nhập'}
              </Button>
            ) : (
              <p className="text-sm text-slate-500">Đăng nhập để gửi yêu cầu tham gia.</p>
            )
          ) : null}

          {club.viewer.canManage ? <Button variant="secondary">Quản lý CLB</Button> : null}
        </div>

        {joinError ? <p className="mt-3 text-sm text-red-600">{joinError}</p> : null}
      </Card>
    </section>
  )
}

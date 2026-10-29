import { http, HttpResponse } from 'msw'
import type {
  CheckInResult,
  ClubDetail,
  ClubSummary,
  EventDetail,
  EventSummary,
  RegisterResult,
  Registration,
  User,
} from '../types/api'
import { clubs, departments, events, memberships, registrations, trainingPointLogs, users } from './fixtures'
import type { MockClub, MockEvent } from './fixtures'

const ok = <T>(data: T, init?: { meta?: unknown; status?: number }) =>
  HttpResponse.json({ data, meta: init?.meta }, { status: init?.status ?? 200 })

const fail = (status: number, code: string, message: string, details?: unknown[]) =>
  HttpResponse.json({ error: { code, message, details } }, { status })

function currentUser(request: Request): User | null {
  const header = request.headers.get('Authorization')
  if (!header?.startsWith('Bearer mock-')) return null
  const id = Number(header.slice('Bearer mock-'.length))
  return users.find((user) => user.id === id) ?? null
}

function requireUser(request: Request): User | Response {
  const user = currentUser(request)
  return user ?? fail(401, 'UNAUTHENTICATED', 'Bạn cần đăng nhập')
}

function paginate<T>(items: T[], request: Request) {
  const url = new URL(request.url)
  const page = Number(url.searchParams.get('page') ?? 1)
  const limit = Number(url.searchParams.get('limit') ?? 20)
  const start = (page - 1) * limit

  return {
    data: items.slice(start, start + limit),
    meta: {
      page,
      limit,
      total: items.length,
      totalPages: Math.max(1, Math.ceil(items.length / limit)),
    },
  }
}

const countRegistered = (eventId: number) =>
  registrations.filter((r) => r.eventId === eventId && r.status === 'REGISTERED').length

const countWaitlisted = (eventId: number) =>
  registrations.filter((r) => r.eventId === eventId && r.status === 'WAITLISTED').length

function toClubSummary(club: MockClub): ClubSummary {
  return {
    id: club.id,
    name: club.name,
    description: club.description,
    logoUrl: club.logoUrl,
    status: club.status,
    memberCount: memberships.filter((m) => m.clubId === club.id && m.status === 'ACTIVE').length,
  }
}

function toEventSummary(event: MockEvent): EventSummary {
  const registeredCount = countRegistered(event.id)
  return {
    id: event.id,
    name: event.name,
    status: event.status,
    organizer: { type: event.organizerType, id: event.organizerId, name: event.organizerName },
    coverUrl: event.coverUrl,
    startTime: event.startTime,
    endTime: event.endTime,
    location: event.location,
    trainingPoints: event.trainingPoints,
    capacity: event.capacity,
    registeredCount,
    seatsLeft: Math.max(0, event.capacity - registeredCount),
    isFull: registeredCount >= event.capacity,
  }
}

function toRegistration(registrationId: number): Registration | null {
  const registration = registrations.find((r) => r.id === registrationId)
  const event = registration && events.find((e) => e.id === registration.eventId)
  if (!registration || !event) return null

  return {
    id: registration.id,
    status: registration.status,
    checkedInAt: registration.checkedInAt,
    qrToken: registration.qrToken,
    event: {
      id: event.id,
      name: event.name,
      startTime: event.startTime,
      location: event.location,
      trainingPoints: event.trainingPoints,
      organizer: { name: event.organizerName },
    },
  }
}

const tokensFor = (user: User) => ({
  accessToken: `mock-${user.id}`,
  refreshToken: `mock-refresh-${user.id}`,
})

export const handlers = [
  http.get('/api/health', () => ok({ ok: true })),

  http.post('/api/auth/login', async ({ request }) => {
    const { email } = (await request.json()) as { email: string; password: string }
    const user = users.find((candidate) => candidate.email === email)
    if (!user) return fail(401, 'INVALID_CREDENTIALS', 'Email hoặc mật khẩu không đúng')
    return ok({ user, ...tokensFor(user) })
  }),

  http.post('/api/auth/register', async ({ request }) => {
    const body = (await request.json()) as {
      name: string
      email: string
      password: string
      phone?: string
      studentId: string
    }

    if (users.some((user) => user.email === body.email)) {
      return fail(409, 'EMAIL_TAKEN', 'Email đã được sử dụng')
    }
    if (users.some((user) => user.studentProfile?.studentId === body.studentId)) {
      return fail(409, 'STUDENT_ID_TAKEN', 'Mã số sinh viên đã được sử dụng')
    }

    const user: User = {
      id: users.length + 1,
      name: body.name,
      email: body.email,
      phone: body.phone ?? null,
      role: 'STUDENT',
      studentProfile: { studentId: body.studentId, className: null, department: null },
    }
    users.push(user)
    return ok({ user, ...tokensFor(user) }, { status: 201 })
  }),

  http.post('/api/auth/refresh', async ({ request }) => {
    const { refreshToken } = (await request.json()) as { refreshToken: string }
    const id = Number(refreshToken.replace('mock-refresh-', ''))
    const user = users.find((candidate) => candidate.id === id)
    if (!user) return fail(401, 'UNAUTHENTICATED', 'Refresh token không hợp lệ')
    return ok(tokensFor(user))
  }),

  http.post('/api/auth/logout', () => ok({ ok: true })),

  http.get('/api/auth/me', ({ request }) => {
    const user = requireUser(request)
    if (user instanceof Response) return user
    return ok(user)
  }),

  http.get('/api/clubs', ({ request }) => {
    const url = new URL(request.url)
    const search = (url.searchParams.get('search') ?? '').toLowerCase()
    const status = url.searchParams.get('status') ?? 'APPROVED'

    const filtered = clubs
      .filter((club) => club.status === status)
      .filter((club) => club.name.toLowerCase().includes(search))
      .map(toClubSummary)

    return HttpResponse.json(paginate(filtered, request))
  }),

  http.get('/api/clubs/:id', ({ request, params }) => {
    const club = clubs.find((candidate) => candidate.id === Number(params.id))
    if (!club) return fail(404, 'NOT_FOUND', 'Không tìm thấy CLB')

    const user = currentUser(request)
    const membership = memberships.find((m) => m.clubId === club.id && m.userId === user?.id)
    const canManage =
      user?.role === 'ADMIN' || membership?.position === 'OWNER' || membership?.position === 'OFFICER'

    const detail: ClubDetail = {
      ...toClubSummary(club),
      createdAt: club.createdAt,
      viewer: {
        canManage: Boolean(canManage),
        myMembership: membership
          ? { id: membership.id, status: membership.status, position: membership.position }
          : null,
      },
    }
    return ok(detail)
  }),

  http.post('/api/clubs/:id/join-requests', ({ request, params }) => {
    const user = requireUser(request)
    if (user instanceof Response) return user

    const clubId = Number(params.id)
    const existing = memberships.find((m) => m.clubId === clubId && m.userId === user.id)
    if (existing && existing.status !== 'LEFT') {
      return fail(409, 'ALREADY_MEMBER', 'Bạn đã gửi yêu cầu hoặc đang là thành viên CLB')
    }

    const membership = {
      id: memberships.length + 1,
      userId: user.id,
      clubId,
      status: 'PENDING' as const,
      position: 'MEMBER' as const,
    }
    memberships.push(membership)
    return ok({ id: membership.id, status: membership.status }, { status: 201 })
  }),

  http.get('/api/events', ({ request }) => {
    const url = new URL(request.url)
    const status = url.searchParams.get('status')
    const search = (url.searchParams.get('search') ?? '').toLowerCase()

    const filtered = events
      .filter((event) => (status ? event.status === status : true))
      .filter((event) => event.name.toLowerCase().includes(search))
      .sort((a, b) => a.startTime.localeCompare(b.startTime))
      .map(toEventSummary)

    return HttpResponse.json(paginate(filtered, request))
  }),

  http.get('/api/events/:id', ({ request, params }) => {
    const event = events.find((candidate) => candidate.id === Number(params.id))
    if (!event) return fail(404, 'NOT_FOUND', 'Không tìm thấy sự kiện')

    const user = currentUser(request)
    const myRegistration = registrations.find(
      (r) => r.eventId === event.id && r.userId === user?.id && r.status !== 'CANCELLED',
    )
    const summary = toEventSummary(event)
    const deadlinePassed = new Date(event.registrationDeadline).getTime() < Date.now()

    const detail: EventDetail = {
      ...summary,
      description: event.description,
      speaker: event.speaker,
      registrationDeadline: event.registrationDeadline,
      waitlistCount: countWaitlisted(event.id),
      viewer: {
        canManage: Boolean(user && (user.role === 'ADMIN' || user.id === 1)),
        canRegister: event.status === 'PUBLISHED' && !deadlinePassed && !myRegistration,
        myRegistration: myRegistration
          ? { id: myRegistration.id, status: myRegistration.status }
          : null,
      },
    }
    return ok(detail)
  }),

  http.post('/api/events/:id/registrations', async ({ request, params }) => {
    const user = requireUser(request)
    if (user instanceof Response) return user

    const event = events.find((candidate) => candidate.id === Number(params.id))
    if (!event) return fail(404, 'NOT_FOUND', 'Không tìm thấy sự kiện')

    const existing = registrations.find(
      (r) => r.eventId === event.id && r.userId === user.id && r.status !== 'CANCELLED',
    )
    if (existing) return fail(409, 'ALREADY_REGISTERED', 'Bạn đã đăng ký sự kiện này')

    if (event.status !== 'PUBLISHED' || new Date(event.registrationDeadline).getTime() < Date.now()) {
      return fail(409, 'REGISTRATION_CLOSED', 'Sự kiện đã đóng đăng ký')
    }

    const body = (await request.json().catch(() => ({}))) as { force?: boolean }
    if (!body.force) {
      const conflicts = registrations
        .filter((r) => r.userId === user.id && r.status === 'REGISTERED')
        .map((r) => events.find((candidate) => candidate.id === r.eventId))
        .filter((other): other is MockEvent => Boolean(other))
        .filter((other) => other.startTime < event.endTime && other.endTime > event.startTime)

      if (conflicts.length > 0) {
        return fail(409, 'SCHEDULE_CONFLICT', 'Trùng giờ với sự kiện đã đăng ký', [
          ...conflicts.map((other) => ({
            eventId: other.id,
            name: other.name,
            startTime: other.startTime,
            endTime: other.endTime,
          })),
        ])
      }
    }

    const isFull = countRegistered(event.id) >= event.capacity
    const registration = {
      id: registrations.length + 1,
      userId: user.id,
      eventId: event.id,
      status: isFull ? ('WAITLISTED' as const) : ('REGISTERED' as const),
      qrToken: isFull ? null : `qr-${registrations.length + 1}`,
      checkedInAt: null,
      createdAt: new Date().toISOString(),
    }
    registrations.push(registration)

    const result: RegisterResult = {
      id: registration.id,
      status: registration.status,
      qrToken: registration.qrToken,
      waitlistPosition: isFull ? countWaitlisted(event.id) : null,
    }
    return ok(result, { status: 201 })
  }),

  http.get('/api/me/registrations', ({ request }) => {
    const user = requireUser(request)
    if (user instanceof Response) return user

    const url = new URL(request.url)
    const scope = url.searchParams.get('scope') ?? 'upcoming'
    const now = Date.now()

    const items = registrations
      .filter((r) => r.userId === user.id)
      .map((r) => toRegistration(r.id))
      .filter((item): item is Registration => item !== null)
      .filter((item) =>
        scope === 'past'
          ? new Date(item.event.startTime).getTime() < now
          : new Date(item.event.startTime).getTime() >= now,
      )

    return ok(items)
  }),

  http.get('/api/me/training-points/semesters', ({ request }) => {
    const user = requireUser(request)
    if (user instanceof Response) return user

    const semesters = [...new Set(trainingPointLogs.map((log) => log.semester))].sort().reverse()
    const items = semesters.map((semester) => {
      const [year, term] = semester.split('-')
      return {
        semester,
        label: `HK${term} ${year}–${Number(year) + 1}`,
        totalPoints: trainingPointLogs
          .filter((log) => log.semester === semester && log.userId === user.id)
          .reduce((sum, log) => sum + log.points, 0),
      }
    })
    return ok(items)
  }),

  http.get('/api/me/training-points', ({ request }) => {
    const user = requireUser(request)
    if (user instanceof Response) return user

    const url = new URL(request.url)
    const semester = url.searchParams.get('semester')
    const logs = trainingPointLogs
      .filter((log) => log.userId === user.id)
      .filter((log) => (semester ? log.semester === semester : true))

    return ok({
      semester,
      totalPoints: logs.reduce((sum, log) => sum + log.points, 0),
      logs: logs.map((log) => ({
        id: log.id,
        points: log.points,
        createdAt: log.createdAt,
        event: {
          id: log.eventId,
          name: events.find((event) => event.id === log.eventId)?.name ?? '',
          startTime: events.find((event) => event.id === log.eventId)?.startTime ?? '',
        },
      })),
    })
  }),

  http.post('/api/check-in', async ({ request }) => {
    const user = requireUser(request)
    if (user instanceof Response) return user

    const { qrToken } = (await request.json()) as { qrToken: string }
    const registration = registrations.find((r) => r.qrToken === qrToken)
    if (!registration) return fail(409, 'INVALID_QR_TOKEN', 'Mã QR không hợp lệ')
    if (registration.status === 'CANCELLED') {
      return fail(409, 'REGISTRATION_CANCELLED', 'Vé đã bị hủy')
    }
    if (registration.checkedInAt) {
      return fail(409, 'ALREADY_CHECKED_IN', 'Vé này đã được điểm danh')
    }

    const event = events.find((candidate) => candidate.id === registration.eventId)
    registration.checkedInAt = new Date().toISOString()

    const result: CheckInResult = {
      registrationId: registration.id,
      checkedInAt: registration.checkedInAt,
      pointsAwarded: event?.trainingPoints ?? 0,
      attendee: {
        id: registration.userId,
        name: users.find((candidate) => candidate.id === registration.userId)?.name ?? 'Sinh viên',
        studentId: '22520001',
        className: 'KTMT2022',
      },
      event: { id: event?.id ?? 0, name: event?.name ?? '' },
    }
    return ok(result)
  }),

  http.get('/api/events/:id/stats', ({ params }) => {
    const event = events.find((candidate) => candidate.id === Number(params.id))
    if (!event) return fail(404, 'NOT_FOUND', 'Không tìm thấy sự kiện')

    const registeredCount = countRegistered(event.id)
    const checkedInCount = registrations.filter(
      (r) => r.eventId === event.id && r.checkedInAt !== null,
    ).length

    return ok({
      capacity: event.capacity,
      registeredCount,
      waitlistCount: countWaitlisted(event.id),
      checkedInCount,
      cancelledCount: registrations.filter((r) => r.eventId === event.id && r.status === 'CANCELLED').length,
      checkedInPercent: registeredCount === 0 ? 0 : Math.round((checkedInCount / registeredCount) * 100),
      recentCheckIns: [],
    })
  }),

  http.get('/api/admin/clubs', ({ request }) => {
    const url = new URL(request.url)
    const status = url.searchParams.get('status') ?? 'PENDING'
    const items = clubs.filter((club) => club.status === status).map(toClubSummary)
    return HttpResponse.json(paginate(items, request))
  }),

  http.patch('/api/admin/clubs/:id', async ({ request, params }) => {
    const club = clubs.find((candidate) => candidate.id === Number(params.id))
    if (!club) return fail(404, 'NOT_FOUND', 'Không tìm thấy CLB')

    const { action } = (await request.json()) as { action: 'APPROVE' | 'REJECT' }
    club.status = action === 'APPROVE' ? 'APPROVED' : 'REJECTED'
    return ok(toClubSummary(club))
  }),

  http.get('/api/departments', () => ok(departments)),
]

export type Role = 'STUDENT' | 'STAFF' | 'ADMIN'
export type ClubStatus = 'PENDING' | 'APPROVED' | 'REJECTED'
export type MemberStatus = 'PENDING' | 'ACTIVE' | 'LEFT'
export type ClubPosition = 'MEMBER' | 'OFFICER' | 'OWNER'
export type EventStatus = 'DRAFT' | 'PUBLISHED' | 'ONGOING' | 'ENDED' | 'CANCELLED'
export type RegistrationStatus = 'REGISTERED' | 'WAITLISTED' | 'CANCELLED'
export type OrganizerType = 'USER' | 'CLUB' | 'DEPARTMENT'

export interface User {
  id: number
  name: string
  email: string
  phone: string | null
  role: Role
  studentProfile: {
    studentId: string
    className: string | null
    department: { id: number; name: string } | null
  } | null
}

export interface OrganizerRef {
  type: OrganizerType
  id: number
  name: string
}

export interface Membership {
  id: number
  status: MemberStatus
  position: ClubPosition
}

export interface ClubSummary {
  id: number
  name: string
  description: string | null
  logoUrl: string | null
  status: ClubStatus
  memberCount: number
}

export interface ClubDetail extends ClubSummary {
  createdAt: string
  viewer: {
    canManage: boolean
    myMembership: Membership | null
  }
}

export interface EventSummary {
  id: number
  name: string
  status: EventStatus
  organizer: OrganizerRef
  coverUrl: string | null
  startTime: string
  endTime: string
  location: string
  trainingPoints: number
  capacity: number
  registeredCount: number
  seatsLeft: number
  isFull: boolean
}

export interface EventDetail extends EventSummary {
  description: string | null
  speaker: string | null
  registrationDeadline: string
  waitlistCount: number
  viewer: {
    canManage: boolean
    canRegister: boolean
    myRegistration: { id: number; status: RegistrationStatus } | null
  }
}

export interface Registration {
  id: number
  status: RegistrationStatus
  checkedInAt: string | null
  qrToken: string | null
  event: {
    id: number
    name: string
    startTime: string
    location: string
    trainingPoints: number
    organizer: { name: string }
  }
}

export interface RegisterResult {
  id: number
  status: RegistrationStatus
  qrToken: string | null
  waitlistPosition: number | null
}

export interface EventStats {
  capacity: number
  registeredCount: number
  waitlistCount: number
  checkedInCount: number
  cancelledCount: number
  checkedInPercent: number
  recentCheckIns: { name: string; studentId: string; checkedInAt: string }[]
}

export interface CheckInResult {
  registrationId: number
  checkedInAt: string
  pointsAwarded: number
  attendee: { id: number; name: string; studentId: string; className: string | null }
  event: { id: number; name: string }
}

export interface SemesterSummary {
  semester: string
  label: string
  totalPoints: number
}

export interface TrainingPointLog {
  id: number
  points: number
  createdAt: string
  event: { id: number; name: string; startTime: string }
}

export interface PageMeta {
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface AuthResult {
  user: User
  accessToken: string
  refreshToken: string
}

export interface ApiErrorPayload {
  error: {
    code: string
    message: string
    details?: unknown[]
  }
}

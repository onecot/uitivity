import type {
  ClubPosition,
  ClubStatus,
  EventStatus,
  MemberStatus,
  RegistrationStatus,
  Role,
} from './api'

export const ROLE_LABEL: Record<Role, string> = {
  STUDENT: 'Sinh viên',
  STAFF: 'Cán bộ / Giảng viên',
  ADMIN: 'Quản trị viên',
}

export const CLUB_STATUS_LABEL: Record<ClubStatus, string> = {
  PENDING: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Từ chối',
}

export const MEMBER_STATUS_LABEL: Record<MemberStatus, string> = {
  PENDING: 'Chờ duyệt',
  ACTIVE: 'Đang tham gia',
  LEFT: 'Đã rời',
}

export const POSITION_LABEL: Record<ClubPosition, string> = {
  MEMBER: 'Thành viên',
  OFFICER: 'Cán bộ CLB',
  OWNER: 'Chủ nhiệm CLB',
}

export const EVENT_STATUS_LABEL: Record<EventStatus, string> = {
  DRAFT: 'Nháp',
  PUBLISHED: 'Đang mở đăng ký',
  ONGOING: 'Đang diễn ra',
  ENDED: 'Đã kết thúc',
  CANCELLED: 'Đã hủy',
}

export const REGISTRATION_STATUS_LABEL: Record<RegistrationStatus, string> = {
  REGISTERED: 'Đã đăng ký',
  WAITLISTED: 'Trong danh sách chờ',
  CANCELLED: 'Đã hủy',
}

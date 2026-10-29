import type { ClubPosition, ClubStatus, EventStatus, MemberStatus, RegistrationStatus, User } from '../types/api'

export interface MockClub {
  id: number
  name: string
  description: string
  logoUrl: string | null
  status: ClubStatus
  createdAt: string
}

export interface MockMembership {
  id: number
  userId: number
  clubId: number
  status: MemberStatus
  position: ClubPosition
}

export interface MockEvent {
  id: number
  name: string
  description: string
  coverUrl: string | null
  organizerType: 'CLUB' | 'DEPARTMENT' | 'USER'
  organizerId: number
  organizerName: string
  status: EventStatus
  speaker: string | null
  startTime: string
  endTime: string
  location: string
  trainingPoints: number
  capacity: number
  registrationDeadline: string
}

export interface MockRegistration {
  id: number
  userId: number
  eventId: number
  status: RegistrationStatus
  qrToken: string | null
  checkedInAt: string | null
  createdAt: string
}

export interface MockDepartment {
  id: number
  name: string
}

export const users: User[] = [
  {
    id: 1,
    name: 'Nguyễn Văn A',
    email: 'student@uit.edu.vn',
    phone: '0901234567',
    role: 'STUDENT',
    studentProfile: {
      studentId: '22520001',
      className: 'KTMT2022',
      department: { id: 1, name: 'Khoa Khoa học Máy tính' },
    },
  },
  {
    id: 2,
    name: 'Trần Thị B',
    email: 'staff@uit.edu.vn',
    phone: null,
    role: 'STAFF',
    studentProfile: null,
  },
  {
    id: 3,
    name: 'Lê Quản Trị',
    email: 'admin@uit.edu.vn',
    phone: null,
    role: 'ADMIN',
    studentProfile: null,
  },
]

export const departments: MockDepartment[] = [
  { id: 1, name: 'Khoa Khoa học Máy tính' },
  { id: 2, name: 'Khoa Hệ thống Thông tin' },
  { id: 3, name: 'Khoa Mạng máy tính & Truyền thông' },
]

export const clubs: MockClub[] = [
  {
    id: 1,
    name: 'CLB Lập trình UIT',
    description: 'Sân chơi cho sinh viên yêu thích lập trình, thuật toán và làm sản phẩm.',
    logoUrl: null,
    status: 'APPROVED',
    createdAt: '2025-09-01T00:00:00.000Z',
  },
  {
    id: 2,
    name: 'CLB AI & Data Science',
    description: 'Nghiên cứu machine learning, xử lý dữ liệu và các cuộc thi AI.',
    logoUrl: null,
    status: 'APPROVED',
    createdAt: '2025-09-02T00:00:00.000Z',
  },
  {
    id: 3,
    name: 'CLB An toàn thông tin',
    description: 'CTF, bảo mật ứng dụng và các buổi chia sẻ về an ninh mạng.',
    logoUrl: null,
    status: 'APPROVED',
    createdAt: '2025-09-03T00:00:00.000Z',
  },
  {
    id: 4,
    name: 'CLB Tiếng Anh UIT',
    description: 'Luyện nói, viết học thuật và chuẩn bị cho các kỳ thi chứng chỉ.',
    logoUrl: null,
    status: 'APPROVED',
    createdAt: '2025-09-04T00:00:00.000Z',
  },
  {
    id: 5,
    name: 'CLB Truyền thông & Sự kiện',
    description: 'Tổ chức sự kiện, thiết kế và sản xuất nội dung cho các hoạt động UIT.',
    logoUrl: null,
    status: 'APPROVED',
    createdAt: '2025-09-05T00:00:00.000Z',
  },
  {
    id: 6,
    name: 'CLB Robotics',
    description: 'Chế tạo robot, tham gia cuộc thi và nghiên cứu hệ thống nhúng.',
    logoUrl: null,
    status: 'PENDING',
    createdAt: '2026-10-20T00:00:00.000Z',
  },
]

export const memberships: MockMembership[] = [
  { id: 1, userId: 1, clubId: 1, status: 'ACTIVE', position: 'OFFICER' },
  { id: 2, userId: 1, clubId: 2, status: 'ACTIVE', position: 'MEMBER' },
  { id: 3, userId: 101, clubId: 1, status: 'ACTIVE', position: 'MEMBER' },
  { id: 4, userId: 102, clubId: 1, status: 'ACTIVE', position: 'MEMBER' },
  { id: 5, userId: 103, clubId: 1, status: 'PENDING', position: 'MEMBER' },
]

export const events: MockEvent[] = [
  {
    id: 1,
    name: 'Workshop Git & GitHub',
    description: 'Làm quen Git, quy trình branch/PR và cách làm việc nhóm trên GitHub.',
    coverUrl: null,
    organizerType: 'CLUB',
    organizerId: 1,
    organizerName: 'CLB Lập trình UIT',
    status: 'PUBLISHED',
    speaker: 'ThS. Nguyễn Minh Khoa',
    startTime: '2026-11-05T01:00:00.000Z',
    endTime: '2026-11-05T04:00:00.000Z',
    location: 'Phòng A101',
    trainingPoints: 5,
    capacity: 100,
    registrationDeadline: '2026-11-03T17:00:00.000Z',
  },
  {
    id: 2,
    name: 'Talkshow: AI trong học tập',
    description: 'Cách dùng AI có trách nhiệm trong học tập và nghiên cứu.',
    coverUrl: null,
    organizerType: 'CLUB',
    organizerId: 2,
    organizerName: 'CLB AI & Data Science',
    status: 'PUBLISHED',
    speaker: 'TS. Trần Bảo Long',
    startTime: '2026-11-12T01:00:00.000Z',
    endTime: '2026-11-12T03:00:00.000Z',
    location: 'Hội trường B',
    trainingPoints: 4,
    capacity: 200,
    registrationDeadline: '2026-11-10T17:00:00.000Z',
  },
  {
    id: 3,
    name: 'Cuộc thi Codeathon 2026',
    description: 'Thi lập trình đồng đội trong 10 giờ, đề tài mở.',
    coverUrl: null,
    organizerType: 'CLUB',
    organizerId: 1,
    organizerName: 'CLB Lập trình UIT',
    status: 'PUBLISHED',
    speaker: null,
    startTime: '2026-11-20T00:00:00.000Z',
    endTime: '2026-11-20T10:00:00.000Z',
    location: 'Lab 2',
    trainingPoints: 8,
    capacity: 2,
    registrationDeadline: '2026-11-18T17:00:00.000Z',
  },
  {
    id: 4,
    name: 'Ngày hội CLB UIT',
    description: 'Gian hàng giới thiệu các CLB và hoạt động tuyển thành viên.',
    coverUrl: null,
    organizerType: 'DEPARTMENT',
    organizerId: 1,
    organizerName: 'Khoa Khoa học Máy tính',
    status: 'ONGOING',
    speaker: null,
    startTime: '2026-10-29T01:00:00.000Z',
    endTime: '2026-10-29T09:00:00.000Z',
    location: 'Sân trường',
    trainingPoints: 6,
    capacity: 500,
    registrationDeadline: '2026-10-27T17:00:00.000Z',
  },
  {
    id: 5,
    name: 'Seminar: An toàn thông tin cơ bản',
    description: 'Các lỗ hổng phổ biến và cách phòng tránh khi làm web.',
    coverUrl: null,
    organizerType: 'CLUB',
    organizerId: 3,
    organizerName: 'CLB An toàn thông tin',
    status: 'PUBLISHED',
    speaker: 'ThS. Phạm Gia Hân',
    startTime: '2026-12-03T01:00:00.000Z',
    endTime: '2026-12-03T03:30:00.000Z',
    location: 'Phòng B203',
    trainingPoints: 4,
    capacity: 1,
    registrationDeadline: '2026-12-01T17:00:00.000Z',
  },
  {
    id: 6,
    name: 'Lớp học Python cơ bản',
    description: 'Chuỗi 4 buổi học Python cho sinh viên năm nhất.',
    coverUrl: null,
    organizerType: 'CLUB',
    organizerId: 4,
    organizerName: 'CLB Tiếng Anh UIT',
    status: 'DRAFT',
    speaker: null,
    startTime: '2026-12-10T01:00:00.000Z',
    endTime: '2026-12-10T03:00:00.000Z',
    location: 'Phòng C105',
    trainingPoints: 2,
    capacity: 40,
    registrationDeadline: '2026-12-08T17:00:00.000Z',
  },
  {
    id: 7,
    name: 'Gala Kết nối UIT',
    description: 'Đêm giao lưu giữa các CLB, sinh viên và cựu sinh viên.',
    coverUrl: null,
    organizerType: 'CLUB',
    organizerId: 5,
    organizerName: 'CLB Truyền thông & Sự kiện',
    status: 'PUBLISHED',
    speaker: null,
    startTime: '2026-12-20T10:00:00.000Z',
    endTime: '2026-12-20T14:00:00.000Z',
    location: 'Nhà văn hóa',
    trainingPoints: 10,
    capacity: 300,
    registrationDeadline: '2026-12-15T17:00:00.000Z',
  },
  {
    id: 8,
    name: 'Hội thảo Khoa học sinh viên',
    description: 'Báo cáo kết quả nghiên cứu của các nhóm sinh viên.',
    coverUrl: null,
    organizerType: 'DEPARTMENT',
    organizerId: 1,
    organizerName: 'Khoa Khoa học Máy tính',
    status: 'ENDED',
    speaker: 'PGS. Lê Hoàng Nam',
    startTime: '2026-10-10T01:00:00.000Z',
    endTime: '2026-10-10T05:00:00.000Z',
    location: 'Hội trường A',
    trainingPoints: 6,
    capacity: 150,
    registrationDeadline: '2026-10-08T17:00:00.000Z',
  },
]

export const registrations: MockRegistration[] = [
  {
    id: 1,
    userId: 1,
    eventId: 1,
    status: 'REGISTERED',
    qrToken: 'qr-demo-1',
    checkedInAt: null,
    createdAt: '2026-10-26T02:00:00.000Z',
  },
  {
    id: 2,
    userId: 1,
    eventId: 5,
    status: 'WAITLISTED',
    qrToken: null,
    checkedInAt: null,
    createdAt: '2026-10-27T02:00:00.000Z',
  },
  { id: 3, userId: 101, eventId: 3, status: 'REGISTERED', qrToken: 'qr-3', checkedInAt: null, createdAt: '2026-10-20T02:00:00.000Z' },
  { id: 4, userId: 102, eventId: 3, status: 'REGISTERED', qrToken: 'qr-4', checkedInAt: null, createdAt: '2026-10-20T03:00:00.000Z' },
  { id: 5, userId: 103, eventId: 5, status: 'REGISTERED', qrToken: 'qr-5', checkedInAt: null, createdAt: '2026-10-21T03:00:00.000Z' },
]

export const trainingPointLogs = [
  { id: 1, userId: 1, points: 6, semester: '2026-1', eventId: 8, createdAt: '2026-10-10T06:00:00.000Z' },
  { id: 2, userId: 1, points: 5, semester: '2025-2', eventId: 1, createdAt: '2026-03-15T06:00:00.000Z' },
  { id: 3, userId: 1, points: 4, semester: '2025-2', eventId: 2, createdAt: '2026-04-02T06:00:00.000Z' },
]

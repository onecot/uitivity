export type Role = "STUDENT" | "STAFF" | "ADMIN";

export type StudentProfile = {
  studentId: string;
  className: string | null;
  department: { id: number; name: string } | null;
};

export type User = {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  role: Role;
  createdAt: string;
  studentProfile: StudentProfile | null;
};

export type AuthResponse = {
  data: { user: User; accessToken: string };
};

export type LoginPayload = {
  email: string;
  password: string;
};

export type RegisterPayload = {
  name: string;
  email: string;
  password: string;
  phone?: string;
  studentId: string;
};

export type EventStatus = "DRAFT" | "PUBLISHED" | "ONGOING" | "ENDED" | "CANCELLED";

export type EventOrganizer = {
  type: "CLUB" | "DEPARTMENT" | "USER";
  id: number;
  name: string;
  logoUrl: string | null;
};

export type EventPhase = "UPCOMING" | "ONGOING" | "ENDED";

export type EventTag = {
  id: number;
  name: string;
  slug: string;
  sortOrder?: number;
};

export type EventVisibility = "PUBLIC" | "CLUB_MEMBERS";

export type ApiEvent = {
  id: number;
  name: string;
  description: string | null;
  coverUrl: string | null;
  speaker: string | null;
  status: EventStatus;
  visibility?: EventVisibility;
  startTime: string;
  // Null when the announcement/creator left the end time open.
  endTime: string | null;
  location: string;
  trainingPoints: number;
  // Null means no seat limit.
  capacity: number | null;
  registrationDeadline: string;
  createdAt: string;
  organizer: EventOrganizer;
  registeredCount: number;
  waitlistCount: number;
  seatsLeft: number | null;
  isFull: boolean;
  phase: EventPhase;
  sourceUrl: string | null;
  partnerName: string | null;
  sourceCheckedAt: string | null;
  tags: EventTag[];
};

export type PaginationMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export type ListEventsResponse = {
  data: ApiEvent[];
  meta: PaginationMeta;
};

export type Membership = {
  id: number;
  status: "PENDING" | "ACTIVE" | "LEFT";
  position: "MEMBER" | "OFFICER" | "OWNER";
  joinedAt: string | null;
  club: { id: number; name: string; logoUrl: string | null; status: string };
};

export type MyClubsResponse = {
  data: Membership[];
};

export type RegistrationStatus = "REGISTERED" | "WAITLISTED" | "CANCELLED";

export type MyRegistrationEvent = {
  id: number;
  name: string;
  status: EventStatus;
  startTime: string;
  endTime: string | null;
  location: string;
  coverUrl: string | null;
  trainingPoints: number;
  capacity: number | null;
  organizer: EventOrganizer;
};

export type MyRegistration = {
  id: number;
  status: RegistrationStatus;
  qrToken: string | null;
  checkedInAt: string | null;
  createdAt: string;
  waitlistPosition: number | null;
  event: MyRegistrationEvent;
};

export type MyRegistrationsResponse = {
  data: MyRegistration[];
};

export type CheckInResult = {
  registrationId: number;
  checkedInAt: string;
  pointsAwarded: number;
  attendee: { name: string; studentId: string; className: string | null };
  event: { id: number; name: string };
};

export type CheckInResponse = {
  data: CheckInResult;
};

export type TrainingPointLog = {
  id: number;
  points: number;
  semester: string;
  createdAt: string;
  event: { id: number; name: string; startTime: string; status: EventStatus };
};

export type SemesterTotal = {
  semester: string;
  total: number;
};

export type TrainingPoints = {
  semester: string;
  totalPoints: number;
  logs: TrainingPointLog[];
  semesters: SemesterTotal[];
};

export type TrainingPointsResponse = {
  data: TrainingPoints;
};

export type ManagedEvent = ApiEvent & { checkedInCount: number };

export type MyEventsResponse = {
  data: ManagedEvent[];
  meta: PaginationMeta;
};

export type MyOrganizer = {
  type: "CLUB" | "DEPARTMENT";
  id: number;
  name: string;
  logoUrl: string | null;
};

export type MyOrganizersResponse = {
  data: MyOrganizer[];
};

export type EventChange = {
  type: "CANCELLED" | "RESCHEDULED";
  oldStart: string | null;
  newStart: string | null;
  oldEnd: string | null;
  newEnd: string | null;
  oldLocation: string | null;
  newLocation: string | null;
  createdAt: string;
};

export type EventDetailResponse = {
  data: ApiEvent & { changes: EventChange[] };
  viewer: { canManage: boolean } | null;
};

export type EventAnnouncementsResponse = {
  data: EventAnnouncement[];
};

export type EventAnnouncement = {
  id: number;
  message: string;
  createdAt: string;
  author: { id: number; name: string };
};

export type TopicTag = EventTag & { eventCount: number; sortOrder?: number };

export type TopicTagsResponse = {
  data: TopicTag[];
};

export type FollowedUnit = { id: number; name: string; logoUrl?: string | null };

export type Follows = {
  tags: EventTag[];
  clubs: FollowedUnit[];
  departments: FollowedUnit[];
};

export type FollowsResponse = {
  data: Follows;
};

export type UnitListResponse = {
  data: FollowedUnit[];
};

export type NotificationSettings = {
  reminderHoursBefore: number;
  reminderRepeats: number;
  notifyNewEvents: boolean;
  notifyChanges: boolean;
  notificationsSeenAt: string | null;
};

export type NotificationSettingsResponse = {
  data: NotificationSettings;
};

export type NewEventNotification = {
  id: number;
  name: string;
  startTime: string;
  endTime: string | null;
  location: string;
  createdAt: string;
  organizer: {
    club: { name: string } | null;
    department: { name: string } | null;
    user: { name: string } | null;
  };
};

export type ChangeNotification = EventChange & {
  id: number;
  event: { id: number; name: string };
};

export type ReminderNotification = {
  registrationId: number;
  reminderNumber: number;
  dueAt: string;
  startsInMs: number;
  event: { id: number; name: string; startTime: string; endTime: string | null; location: string };
};

export type AnnouncementNotification = {
  id: number;
  message: string;
  createdAt: string;
  event: { id: number; name: string };
};

export type NotificationFeed = {
  newEvents: NewEventNotification[];
  changes: ChangeNotification[];
  announcements: AnnouncementNotification[];
  reminders: ReminderNotification[];
  unreadCount: number;
  seenAt: string | null;
  settings: Pick<
    NotificationSettings,
    "reminderHoursBefore" | "reminderRepeats" | "notifyNewEvents" | "notifyChanges"
  >;
};

export type NotificationFeedResponse = {
  data: NotificationFeed;
};

export type RegistrationTicket = {
  id: number;
  status: RegistrationStatus;
  qrToken: string | null;
  waitlistPosition: number | null;
};

export type RegistrationTicketResponse = {
  data: RegistrationTicket;
};

export type ClubStatus = "PENDING" | "APPROVED" | "REJECTED";
export type MemberStatus = "PENDING" | "ACTIVE" | "LEFT";
export type ClubPosition = "MEMBER" | "OFFICER" | "OWNER";

export type ClubSummary = {
  id: number;
  name: string;
  description: string | null;
  logoUrl: string | null;
  status: ClubStatus;
  memberCount: number;
};

export type ClubListResponse = {
  data: ClubSummary[];
  meta: PaginationMeta;
};

export type ClubViewer = {
  canManage: boolean;
  myMembership: {
    id: number;
    status: MemberStatus;
    position: ClubPosition;
  } | null;
};

export type ClubDetail = ClubSummary & {
  createdAt: string;
  viewer: ClubViewer | null;
};

export type ClubDetailResponse = {
  data: ClubDetail;
};

/**
 * `studentId` and `className` are only present when the caller manages the club.
 * Public rosters omit them.
 */
export type ClubMember = {
  userId: number;
  name: string;
  studentId?: string | null;
  className?: string | null;
  status: MemberStatus;
  position: ClubPosition;
  joinedAt: string | null;
};

export type ClubMembersResponse = {
  data: ClubMember[];
  meta: PaginationMeta;
};

export type JoinClubResponse = {
  data: { id: number; status: MemberStatus; position: ClubPosition };
};

export type LeaveClubResponse = {
  data: { status: MemberStatus; leftAt: string | null };
};

export type AdminClubMember = {
  userId: number;
  name: string;
  email: string;
  studentId: string | null;
  position: "OWNER" | "OFFICER" | "MEMBER";
};

export type AdminClub = {
  id: number;
  name: string;
  description: string | null;
  logoUrl: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  createdAt: string;
  memberCount: number;
  members?: AdminClubMember[];
};

export type AdminDepartment = {
  id: number;
  name: string;
  logoUrl: string | null;
  staff: Array<{
    user: { id: number; name: string; email: string; role: "STUDENT" | "STAFF" | "ADMIN" };
  }>;
};

export type AdminEventRow = {
  id: number;
  name: string;
  status: EventStatus;
  startTime: string;
  endTime: string | null;
  location: string;
  capacity: number | null;
  organizer: { type: "CLUB" | "DEPARTMENT" | "USER"; name: string };
  registeredCount: number;
};

export type AdminUser = {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  role: "STUDENT" | "STAFF" | "ADMIN";
  avatarUrl: string | null;
  createdAt: string;
  studentProfile: {
    studentId: string;
    className: string | null;
    department: { id: number; name: string } | null;
  } | null;
};

export type AdminListResponse<T> = {
  data: T[];
  meta: PaginationMeta;
};

export type UploadPurpose = "covers" | "avatars" | "logos";

export type UploadResponse = {
  url: string;
  pathname: string;
  contentType: string;
  size: number;
};

export type EventReport = {
  eventId: number;
  eventName: string;
  capacity: number | null;
  registered: number;
  waitlisted: number;
  cancelled: number;
  checkedIn: number;
  /** Whole percentage of registered attendees who checked in. */
  attendanceRate: number;
  pointsAwarded: number;
};

export type ProfileUpdateInput = {
  name?: string;
  phone?: string | null;
  avatarUrl?: string | null;
};

export type EventAttendee = {
  id: number;
  status: RegistrationStatus;
  checkedInAt: string | null;
  createdAt: string;
  waitlistPosition: number | null;
  user: {
    id: number;
    name: string;
    email: string;
    avatarUrl: string | null;
    studentId: string | null;
    className: string | null;
  };
};

export type EventAttendeesResponse = {
  data: EventAttendee[];
};

export type EventReportResponse = {
  data: EventReport;
};

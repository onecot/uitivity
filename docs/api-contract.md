> Historical note: the LISTED event kind was removed on 2026-11-24. Every event
> is managed now; sections below that mention LISTED describe the earlier design.

# UITivity — API Contract (FE ⇄ BE)

> **Trạng thái:** đã chốt 2026-10-29 (FE duyệt; B đọc lại trước khi viết API).
> **Cập nhật:** 2026-11-17 (auth implemented)
> **Nguồn chuẩn:** `docs/uitivity-spec.md` (schema).
> **Purpose:** shared frontend/backend API expectations. Swagger (`/api/docs`)
> is the machine-readable version; this file is the human-readable contract and
> decision log. Frontend routes and presentation notes below are historical
> integration examples from the removed product UI, not implementation work for
> the current skeleton. JSON payloads remain API reference material.
>
> **Skeleton note (2026-11-16):** the repository was rebuilt backend-first. The
> base path is now `/api/v1` (health is `GET /api/v1/health`), the frontend is a
> bare React + Vite template. `registrations` keeps unique `(user_id, event_id)`;
> re-registration after cancellation updates the cancelled row. See
> `docs/adr/001-registration-uniqueness.md`. Envelopes, error codes and pagination
> below are unchanged and remain the contract.
>
> **[CUT: out of scope for this delivery]** Schedule-conflict detection,
> Socket.IO, admin club creation/approval, statistics, and recommendations are
> marked below but are not implementation commitments.

---

## 0. Quyết định đã chốt

### 0.1. Trả lời 10 Open Questions ✅

| OQ | Đề xuất | Ảnh hưởng FE |
|---|---|---|
| OQ-01 `student_id` unique | **Có, `@unique` + bắt buộc.** MSSV là duy nhất toàn trường, có trường hợp cá biệt thì xử lý bằng dữ liệu, không phải bằng schema | Form đăng ký có ô "Mã số sinh viên" bắt buộc, hiển thị lỗi `STUDENT_ID_TAKEN` |
| OQ-02 `attended` | **Bỏ `attended`, suy ra từ `checked_in_at != null`.** Một nguồn sự thật cho "đã điểm danh" | Badge "Đã điểm danh" đọc từ `checkedInAt`, không đọc `status` |
| OQ-03 `semester` | **Chuỗi `"2024-1"` / `"2024-2"`.** FE ghép nhãn "HK1 2024–2025" từ chuỗi này, không cần `year`/`term` riêng | Dropdown lọc học kỳ lấy từ `GET /me/training-points/semesters` |
| OQ-04 `speaker` | **String nhập tay.** Khách mời ngoài UIT không có tài khoản | Input text thường |
| OQ-05 chức vụ CLB | **Thêm `club_members.position` enum `MEMBER/OFFICER/OWNER`, default `MEMBER`.** Cần cho MUST #3 "officer duyệt đơn" | Trang quản lý thành viên có dropdown gán chức vụ; nút "Duyệt đơn" chỉ hiện khi `canManage` |
| OQ-06 `organizers` | **Giữ bảng, validate ở tầng service.** Nhưng API **luôn trả object đã chuẩn hoá** `organizer: { type, id, name }` để FE không phụ thuộc shape DB | FE chỉ đọc `organizer.name` / `organizer.type`, không cần biết OQ-06 chốt gì |
| OQ-07 khoa của SV | **Thêm `student_profiles.department_id` (nullable).** Rẻ, mở đường cho "sự kiện của khoa em" | Hồ sơ SV hiện "Khoa"; lọc sự kiện theo khoa (P2) |
| OQ-08 quy ước enum | **SCREAMING_SNAKE_CASE cho tất cả** (`DRAFT`, `PUBLISHED`…). Migrations `users`/`club_members` đã áp dụng chữ HOA rồi, đổi `events`/`registrations` rẻ hơn đổi ngược, và FE dùng bảng nhãn nên không ảnh hưởng UI | Bảng map nhãn ở §2 dùng key chữ HOA |
| OQ-09 ai quét vé | **Thêm `registrations.checked_in_by` (nullable → `users.id`).** Truy vết khi demo điểm danh sai | Dashboard cột "Điểm danh bởi" |
| OQ-10 chống trùng lịch | [CUT: out of scope for this delivery] **Giữ** trong contract cũ; không triển khai đợt này | Popup cảnh báo khi đăng ký trùng giờ, có nút "Vẫn đăng ký" (§3.5) |

### 0.2. Field bổ sung schema ✅ (đã có trong `schema.prisma`)

Các field FE cần mà ERD gốc chưa có. Thiếu = trang tương ứng chỉ có tiêu đề trống.

| Bảng | Field đề xuất | Vì sao FE cần |
|---|---|---|
| `clubs` | `status` enum `PENDING/APPROVED/REJECTED` | MUST #2 "admin duyệt CLB mới" — không có cột này thì **không có trang duyệt** |
| `clubs` | `description` (Text, nullable) | Trang hồ sơ CLB hiện chỉ có `name` → trang trắng |
| `clubs` | `logo_url` (nullable) | Danh sách CLB cần ảnh để không giống bảng Excel |
| `events` | `description` (Text, nullable) | Trang chi tiết sự kiện cần mô tả |
| `events` | `cover_url` (nullable) | Card sự kiện ong–ngoài |
| `student_profiles` | `class_name` (nullable) | Hồ sơ SV (lớp), phục vụ danh sách điểm danh |

> **Đã duyệt toàn bộ.** Migration `20261029120000_full_schema_and_oq_decisions` đã thêm các field
> này, nên `/admin/clubs` và trang chi tiết sự kiện giữ nguyên trong route map (§6).

---

## 1. Quy ước chung

| Hạng mục | Quy ước |
|---|---|
| Base URL | `/api/v1` (dev: Vite proxy `/api` → `http://localhost:3000`) |
| Versioning | Version in path; Swagger stays outside it at `/api/docs` |
| Content-Type | `application/json` |
| Auth | `Authorization: Bearer <accessToken>`. One access token, TTL 1 day, no refresh token |
| Envelope thành công | `{ "data": <payload> }`, thêm `"meta"` khi có phân trang |
| Envelope lỗi | `{ "error": { "code": "STRING_CODE", "message": "…", "details": [...] } }` |
| Phân trang | `?page=1&limit=20` → `meta: { page, limit, total, totalPages }` |
| Sắp xếp | `?sort=startTime:asc` (mặc định `startTime:asc` cho events) |
| Thời gian | ISO 8601 UTC (`2026-10-15T08:00:00.000Z`) — FE tự đổi sang giờ VN khi hiển thị |
| ID | Int |
| Swagger | `/api/docs` |
| Health | `GET /api/v1/health` → `{ "data": { "ok": true, "db": "up" } }` |

**D-AUTH (locked):** register/login return one `accessToken` in the body. It is
an HS256 JWT containing `id`, `role`, `iat`, and `exp`, valid for one day. There
is no refresh token, no refresh endpoint, and no token revocation. The later
frontend will store it in `localStorage`; the accepted trade-off is persistence
across reloads in exchange for XSS exposure.

**D-PERM (đã chốt, bắt buộc cho FE):** mọi response "có thể tương tác" (`club`, `event`) **trả kèm quyền của
người đang xem** dưới dạng `viewer` — FE không tự suy quyền từ `role`, tránh sai logic:

```jsonc
"viewer": {
  "canManage": true,        // được sửa CLB/sự kiện, duyệt đơn
  "canRegister": false,     // sự kiện: còn slot, chưa qua deadline, chưa đăng ký
  "myMembership": { "id": 12, "status": "ACTIVE", "position": "OFFICER" }, // null nếu chưa tham gia
  "myRegistration": { "id": 88, "status": "REGISTERED" }                   // null nếu chưa đăng ký
}
```

---

## 2. Enum values & Vietnamese labels (historical frontend reference)

```ts
export const ROLE_LABEL = {
  STUDENT: 'Sinh viên',
  STAFF: 'Cán bộ / Giảng viên',
  ADMIN: 'Quản trị viên',
} as const

export const CLUB_MEMBER_STATUS_LABEL = {
  PENDING: 'Chờ duyệt',
  ACTIVE: 'Đang tham gia',
  LEFT: 'Đã rời',
} as const

export const POSITION_LABEL = {
  MEMBER: 'Thành viên',
  OFFICER: 'Cán bộ CLB',
  OWNER: 'Chủ nhiệm CLB',
} as const

export const EVENT_STATUS_LABEL = {
  DRAFT: 'Nháp',
  PUBLISHED: 'Đang mở đăng ký',
  ONGOING: 'Đang diễn ra',
  ENDED: 'Đã kết thúc',
  CANCELLED: 'Đã hủy',
} as const

export const REGISTRATION_STATUS_LABEL = {
  REGISTERED: 'Đã đăng ký',
  WAITLISTED: 'Trong danh sách chờ',
  CANCELLED: 'Đã hủy',
} as const
// "Đã điểm danh" = registration.status === 'REGISTERED' && checkedInAt != null  (theo OQ-02)
```

---

## 3. Endpoints

### 3.1. Auth

| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/api/v1/auth/register` | public | Create a `STUDENT` account + profile and return a token |
| POST | `/api/v1/auth/login` | public | Email/password login |
| GET | `/api/v1/auth/me` | Bearer token | Current safe user + student profile |

`POST /api/v1/auth/register`

```jsonc
// request; email is trimmed/lowercased, studentId is trimmed and must match ^\d{8}$
{ "name": "Nguyen Van A", "email": "a@uit.edu.vn", "password": "secret123",
  "phone": "0901234567", "studentId": "22520001" }
// 201
{ "data": { "user": { "id": 1, "name": "…", "email": "…", "phone": "…",
                      "role": "STUDENT", "createdAt": "…",
                      "studentProfile": { "studentId": "22520001", "className": null,
                                          "department": null } },
            "accessToken": "…" } }
// 400 VALIDATION_ERROR; 409 EMAIL_TAKEN | STUDENT_ID_TAKEN
```

`POST /api/v1/auth/login`

```jsonc
{ "email": "a@uit.edu.vn", "password": "secret123" }
// 200: { "data": { "user": <safe user>, "accessToken": "…" } }
// 400 VALIDATION_ERROR; 401 INVALID_CREDENTIALS (same response for unknown email or wrong password)
```

`GET /api/v1/auth/me`

```jsonc
// Authorization: Bearer <accessToken>
{ "data": { "id": 1, "name": "…", "email": "…", "phone": "…", "role": "STUDENT",
            "createdAt": "…",
            "studentProfile": { "studentId": "22520001", "className": "KTMT2022",
                                "department": { "id": 2, "name": "Khoa Khoa học Máy tính" } } } }
// 401 UNAUTHENTICATED (missing/invalid token, missing account) | TOKEN_EXPIRED
```

No `passwordHash` or `password_hash` ever appears in an API response.

### 3.2. Clubs

| Method | Path | Quyền | Trạng thái | Mô tả |
|---|---|---|---|---|
| GET | `/api/v1/clubs` | public | **đã làm** | Danh sách CLB `APPROVED` + tìm theo tên + phân trang |
| GET | `/api/v1/clubs/:id` | public | **đã làm** | Hồ sơ CLB + `viewer`; CLB chưa duyệt trả 404 cho người ngoài |
| GET | `/api/v1/me/clubs` | đã đăng nhập | **đã làm** | CLB tôi đang tham gia hoặc chờ duyệt (không gồm `LEFT`) |
| POST | `/api/v1/clubs/:id/join` | STUDENT | **đã làm** | Xin gia nhập (→ `PENDING`); dòng `LEFT` cũ được dùng lại |
| GET | `/api/v1/clubs/:id/members` | public cho `ACTIVE`; manager xem mọi status | **đã làm** | `ACTIVE` công khai, không trả MSSV/email; manager thấy thêm `studentId`/`className` |
| PATCH | `/api/v1/clubs/:id/members/:userId` | OFFICER/OWNER của CLB đó | **đã làm** | Duyệt hoặc từ chối (`APPROVE`/`REJECT`) |
| DELETE | `/api/v1/clubs/:id/membership` | thành viên `ACTIVE` | **đã làm** | Tự rời CLB (→ `LEFT`); đơn `PENDING` trả `409 NOT_ACTIVE_MEMBER` |
| POST | `/api/v1/clubs` | STUDENT+ | [CUT: out of scope for this delivery] chưa làm | Gửi đăng ký mở CLB (→ `PENDING`); demo clubs come from seed |
| PATCH | `/api/v1/clubs/:id` | OWNER/ADMIN | chưa làm | Sửa hồ sơ CLB |
| DELETE | `/api/club-members/:id` | chính chủ/OWNER | chưa làm | Rời CLB / xoá thành viên |

> **Chốt 2026-11-18 (slice 3):** hai path cũ `POST /clubs/:id/join-requests` và
> `PATCH /club-members/:id` đã được thay bằng `/clubs/:id/join` và
> `/clubs/:id/members/:userId` cho nhất quán với `GET /clubs/:id/members`.
> `SET_POSITION` chưa làm; `PATCH` hiện chỉ nhận `APPROVE` và `REJECT`.

`GET /api/clubs?search=&status=APPROVED&page=1&limit=20`

```jsonc
{ "data": [ { "id": 3, "name": "CLB Lập trình Web – WebDev Studios", "logoUrl": "…",
              "description": "…", "memberCount": 42, "status": "APPROVED" } ],
  "meta": { "page": 1, "limit": 20, "total": 6, "totalPages": 1 } }
```

`GET /api/clubs/:id`

```jsonc
{ "data": { "id": 3, "name": "…", "description": "…", "logoUrl": "…", "status": "APPROVED",
            "memberCount": 42, "createdAt": "…",
            "viewer": {
              "canManage": true,
              "myMembership": { "id": 12, "status": "ACTIVE", "position": "OFFICER" } } } }
```

`POST /api/v1/clubs/:id/join` → `201 { "data": { "id": 12, "status": "PENDING", "position": "MEMBER" } }`
→ `409 ALREADY_MEMBER` nếu đã `PENDING`/`ACTIVE`; `422 CLUB_NOT_APPROVED` nếu CLB chưa duyệt.
Dòng `LEFT` cũ được reset về `PENDING` (không tạo dòng thứ hai) vì `(club_id, user_id)` unique.

`PATCH /api/v1/clubs/:id/members/:userId`
```jsonc
{ "action": "APPROVE" }   // PENDING → ACTIVE, set joinedAt
{ "action": "REJECT" }    // PENDING → LEFT, set leftAt
```
→ `409 NOT_PENDING` nếu dòng đã được xử lý. `SET_POSITION` chưa làm.
Chỉ `ACTIVE` `OFFICER`/`OWNER` của **chính CLB đó** mới gọi được; officer CLB A
gọi CLB B trả `403 FORBIDDEN`.

### 3.3. Sự kiện

| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| GET | `/api/events` | public | Danh sách + lọc |
| GET | `/api/events/:id` | public | Chi tiết + `viewer` |
| POST | `/api/events` | STUDENT+ (là organizer) | Tạo (→ `DRAFT`) |
| PATCH | `/api/events/:id` | organizer | Sửa |
| DELETE | `/api/events/:id` | organizer | Xoá (chỉ `DRAFT`) |
| POST | `/api/events/:id/publish` | organizer | `DRAFT` → `PUBLISHED` |
| POST | `/api/events/:id/cancel` | organizer/ADMIN | → `CANCELLED` |
| GET | `/api/events/:id/stats` | [CUT: out of scope for this delivery] organizer | Số liệu dashboard (§3.6) |

`GET /api/events?search=&timeframe=upcoming|past|all&page=&limit=`

- `timeframe` defaults to `all` (the historical behaviour). Time is the single
  source of truth: `upcoming` keeps events whose end time is still ahead, `past`
  keeps finished events and sorts them by end time (newest first), `all` sorts by
  start time (newest first). A finished event stays visible whether its status is `ENDED` or
  `PUBLISHED`; only `DRAFT` and `CANCELLED` are hidden. An event without an end
  time uses the same two hour estimate as `phase`.
- The list mixes the two kinds of event: `MANAGED` (registration and tickets run
  inside UITivity) and `LISTED` (a curated link to a public announcement).

```jsonc
{ "data": [ { "id": 10, "name": "Workshop Git", "status": "PUBLISHED",
              "listingType": "MANAGED", "phase": "UPCOMING",
              "organizer": { "type": "CLUB", "id": 3, "name": "CLB Lập trình Web – WebDev Studios" },
              "startTime": "…", "endTime": "…", "location": "…",
              "trainingPoints": 5, "capacity": 100,
              "registeredCount": 87, "seatsLeft": 13, "isFull": false,
              "coverUrl": "…",
              "sourceUrl": null, "registrationUrl": null, "partnerName": null,
              "sourceChannel": null, "sourceCheckedAt": null },
            { "id": 31, "name": "GS. Stefan Fischer: Agentic AI", "status": "PUBLISHED",
              "listingType": "LISTED", "phase": "ENDED",
              "organizer": { "type": "DEPARTMENT", "id": 6, "name": "Khoa Khoa học Máy tính" },
              "trainingPoints": null, "registeredCount": null, "seatsLeft": null,
              "isFull": null, "waitlistCount": null,
              "sourceUrl": "https://forum.uit.edu.vn/t/…", "sourceChannel": "STUDENT_FORUM",
              "registrationUrl": "https://forms.gle/…", "partnerName": null,
              "sourceCheckedAt": "2026-11-22T03:00:00.000Z" } ],
  "meta": { "page": 1, "limit": 20, "total": 17, "totalPages": 1 } }
```

- `phase` is derived from `startTime`/`endTime` (`UPCOMING`, `ONGOING`, `ENDED`),
  so a LISTED event needs no status transition job. `status` still describes the
  record itself and stays `PUBLISHED`.
- For `LISTED` rows the booking columns are `null`: `trainingPoints`,
  `registeredCount`, `waitlistCount`, `seatsLeft`, `isFull`. There is no ticket,
  no check-in and no training point.

`GET /api/events/:id`

```jsonc
{ "data": { "id": 10, "name": "…", "description": "…", "speaker": "TS. Trần B",
            "status": "PUBLISHED", "startTime": "…", "endTime": "…", "location": "…",
            "trainingPoints": 5, "capacity": 100, "registeredCount": 87, "seatsLeft": 13,
            "isFull": false, "waitlistCount": 4, "registrationDeadline": "…",
            "organizer": { "type": "CLUB", "id": 3, "name": "…" },
            "viewer": { "canManage": false, "canRegister": true,
                        "myRegistration": null } } }
```

### 3.3.0. Admin console

`/api/v1/admin/*` requires an `ADMIN` token; every other role gets `403`. The
console is the only way to change platform-wide data without a code edit.

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/v1/admin/clubs?status=PENDING` | Clubs in one status, pending first |
| PATCH | `/api/v1/admin/clubs/:id` | `{"status":"APPROVED"\|"REJECTED"}` |
| GET | `/api/v1/admin/departments` | Departments with their staff |
| POST | `/api/v1/admin/departments/:id/staff` | `{"email":"..."}`; promotes a student to `STAFF` |
| DELETE | `/api/v1/admin/departments/:id/staff/:userId` | Remove department authority |
| GET | `/api/v1/admin/events` | Every event, any organizer (`status`, `search`, paginated) |
| GET | `/api/v1/admin/users` | Accounts (`search`, `role`, paginated; no password field) |
| POST | `/api/v1/admin/users` | Create an account (`name`, `email`, `password`, `role`, optional `studentId`) |
| PATCH | `/api/v1/admin/users/:id` | `{"role":"STUDENT\|STAFF\|ADMIN"}`, never your own role |

An admin may also edit, publish or cancel any event through the normal event
endpoints (`canManageEvent` returns true for the ADMIN role).

### 3.3.1. Organizer views

Both endpoints require a Bearer token. Authority is the same `canManageEvent` rule as event management: an ACTIVE club OWNER/OFFICER, STAFF with a matching `department_staff` row, or an ADMIN (full authority). A caller who manages nothing gets `200` with an empty list, never `403`.

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/v1/me/events` | organizer manager | Events of every managed organizer, all statuses |
| GET | `/api/v1/me/organizers` | authenticated | Organizers the caller may create events for |

`GET /api/v1/me/events?status=DRAFT&page=1&limit=20`

- `status` is optional: `DRAFT`, `PUBLISHED`, `ONGOING`, `ENDED`, `CANCELLED`.
- Sorted by `startTime` descending and paginated like every other list.
- Each item is the public event shape plus `checkedInCount`; `registeredCount` and
  `waitlistCount` come from aggregate queries for the whole page, not one query
  per event.

```jsonc
{ "data": [ { "id": 6, "name": "Lớp học Python cơ bản", "status": "DRAFT",
              "organizer": { "type": "CLUB", "id": 1, "name": "CLB Lập trình Web – WebDev Studios" },
              "startTime": "…", "endTime": "…", "location": "Phòng B2.04",
              "trainingPoints": 2, "capacity": 40,
              "registeredCount": 0, "waitlistCount": 0, "seatsLeft": 40,
              "isFull": false, "checkedInCount": 0 } ],
  "meta": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 } }
```

Errors: `400 VALIDATION_ERROR` for an unknown status; `401 UNAUTHENTICATED`.

`GET /api/v1/me/organizers`

```jsonc
{ "data": [ { "type": "CLUB", "id": 1, "name": "CLB Lập trình Web – WebDev Studios" },
            { "type": "DEPARTMENT", "id": 1, "name": "Khoa Khoa học Máy tính" } ] }
```

Only configured organizers (a row in `organizers`) appear; a club or department
without one is omitted.

### 3.4. Registration and tickets

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/v1/events/:id/registrations` | STUDENT | Register, or join the waitlist when full |
| GET | `/api/v1/me/registrations` | authenticated | Own tickets and waitlist entries |
| DELETE | `/api/v1/registrations/:id` | ticket owner | Cancel a ticket |

There is no `GET /registrations/:id` in this delivery: `/me/registrations`
already carries the QR token and the event status. `scope` filtering is not
implemented; the list is sorted by event start time.

**Registration uniqueness:** a missing `(user_id, event_id)` row is created. A
`CANCELLED` row is reused, with a fresh QR token for `REGISTERED`, a reset
`createdAt`/`checkedInAt`, and `checkedInBy = null`; `WAITLISTED` keeps
`qrToken = null`. An active registration returns `409 ALREADY_REGISTERED`, as
does a concurrent unique-index race (`P2002`).

The unique index does not limit different students. Every registration,
cancellation, and promotion transaction starts with
`SELECT ... FROM events WHERE id = ? FOR UPDATE`, then counts seat holders, so
MySQL REPEATABLE READ cannot serve a stale snapshot. Cancellation promotes the
oldest waitlisted row, ordered by `(created_at, id)`, in the same transaction.
`DELETE` is idempotent: repeating it on a cancelled ticket returns 204 and
promotes nobody.

`POST /api/v1/events/:id/registrations` — no request body.

```jsonc
// 201 — seat available
{ "data": { "id": 88, "status": "REGISTERED",
            "qrToken": "9b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e",
            "waitlistPosition": null } }
// 201 — event full, waitlisted (no QR token)
{ "data": { "id": 89, "status": "WAITLISTED", "qrToken": null, "waitlistPosition": 5 } }
```

Errors:

| HTTP | Code | Meaning |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Event ID is not a positive integer |
| 401 | `UNAUTHENTICATED` | Missing or invalid Bearer token |
| 403 | `FORBIDDEN` | Caller is not a STUDENT, or has no `student_profiles` row |
| 404 | `NOT_FOUND` | Event does not exist, or is still a DRAFT |
| 409 | `ALREADY_REGISTERED` | An active ticket already exists for this student |
| 409 | `REGISTRATION_CLOSED` | Deadline passed, or the event is not PUBLISHED |
| 409 | `EVENT_CANCELLED` | The event was cancelled |

`GET /api/v1/me/registrations`

```jsonc
{ "data": [ { "id": 88, "status": "REGISTERED",
              "qrToken": "9b1c…",        // null unless REGISTERED
              "checkedInAt": null, "createdAt": "2026-11-20T08:00:00.000Z",
              "waitlistPosition": null,  // number only while WAITLISTED
              "event": { "id": 10, "name": "Workshop Git", "status": "PUBLISHED",
                         "startTime": "…", "endTime": "…", "location": "UIT Hall",
                         "coverUrl": null, "trainingPoints": 5, "capacity": 100,
                         "organizer": { "type": "CLUB", "id": 3, "name": "…" } } } ] }
```

`DELETE /api/v1/registrations/:id`

- 204 on success. A `REGISTERED` ticket is set to `CANCELLED` with
  `qrToken = NULL`, and the oldest `WAITLISTED` student is promoted with a new
  QR token. A `WAITLISTED` ticket is cancelled without promotion.
- 403 `FORBIDDEN` when the caller does not own the ticket.
- 404 `NOT_FOUND` when the ticket does not exist.
- 409 `TICKET_ALREADY_CHECKED_IN` for a checked-in ticket.

> **FE:** render `qrToken` with a QR component next to time and location. A
> `WAITLISTED` ticket shows "Waitlist position #5" instead of a QR code.

### 3.5. Check-in

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/v1/check-in` | event organizer manager | Scan a ticket QR token |

There is no `GET /events/:id/stats` endpoint in this delivery.

`POST /api/v1/check-in` — body `{ "qrToken": "9b1c…" }`

```jsonc
// 200
{ "data": { "registrationId": 88, "checkedInAt": "2026-12-01T02:05:00.000Z",
            "pointsAwarded": 5,
            "attendee": { "name": "Nguyen Van A", "studentId": "22520001",
                          "className": "KTMT2022" },
            "event": { "id": 10, "name": "Workshop Git" } } }
```

Rules:

- The scanner must manage the organizer of the ticket's event, using the same
  `canManageEvent` check as event management: an ACTIVE club OWNER/OFFICER, or a
  STAFF whose `department_staff` row matches. A plain student gets 403. ADMIN has
  full authority; there is no "any STAFF can scan" rule.
- One transaction: the ticket is marked checked in with a conditional write over
  `status = 'REGISTERED' AND checked_in_at IS NULL` (`checked_in_by` = scanner),
  then exactly one `training_point_logs` row is inserted with
  `semesterFor(event.startTime)`. A duplicate `(student_id, event_id)` rolls the
  check-in back too.
- Two simultaneous scans of one token: one succeeds, the other gets
  `409 ALREADY_CHECKED_IN`, and only one points row exists.
- `DRAFT` and `CANCELLED` events are refused. No check-in time window is
  enforced; a manager may scan before the event starts.
- The response never contains email, phone, or a password hash.

| HTTP | Code | Meaning |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `qrToken` missing, blank, or too long |
| 401 | `UNAUTHENTICATED` | Missing or invalid Bearer token |
| 403 | `FORBIDDEN` | Scanner cannot manage that event |
| 404 | `INVALID_QR_TOKEN` | No ticket matches the token |
| 404 | `NOT_FOUND` | Event is still a DRAFT |
| 409 | `ALREADY_CHECKED_IN` | Already scanned, including a concurrent scan |
| 409 | `REGISTRATION_CANCELLED` | Ticket was cancelled |
| 409 | `REGISTRATION_WAITLISTED` | Ticket is still on the waitlist |
| 409 | `EVENT_CANCELLED` | Event was cancelled |
| 422 | `STUDENT_PROFILE_MISSING` | No student profile to award points to |

> **FE (scanner):** decode with a QR component, call `/api/v1/check-in` per
> decode, lock the control for 2 s, and show the attendee name and points.

### 3.6. Training points

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/v1/me/training-points?semester=2026-1` | STUDENT with profile | Point total and history |

- `semester` must match `\d{4}-[12]`; anything else is `400 VALIDATION_ERROR`.
- Omitted: the current semester in Asia/Ho_Chi_Minh, where August–December is
  `<year>-1` and January–July is `<year-1>-2`.
- `totalPoints` is `SUM(training_point_logs.points)` for the caller; no running
  total is stored on the profile.
- `logs` are the caller's own rows for that semester, newest first, each joined
  to its event. There is no `/me/training-points/semesters` endpoint.
- `semesters` always lists every semester the caller has points in, newest
  first, as `{ semester, total }`; the `semester` filter does not change it.

```jsonc
{ "data": { "semester": "2026-1", "totalPoints": 12,
            "logs": [ { "id": 5, "points": 6, "semester": "2026-1",
                        "createdAt": "…",
                        "event": { "id": 4, "name": "Ngay hoi CLB UIT",
                                   "startTime": "…", "status": "ENDED" } } ],
            "semesters": [ { "semester": "2026-1", "total": 12 },
                           { "semester": "2025-2", "total": 9 } ] } }
```

### 3.7. Admin

[CUT: out of scope for this delivery] Admin club approval and overview
statistics. Department management remains reference material for a later slice.

| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| GET | `/api/admin/clubs?status=PENDING` | [CUT] ADMIN | Đơn đăng ký mở CLB |
| PATCH | `/api/admin/clubs/:id` | [CUT] ADMIN | `{ "action": "APPROVE" \| "REJECT" }` |
| GET | `/api/departments` | đã đăng nhập | Danh sách khoa |
| POST | `/api/departments` | ADMIN | Tạo khoa |
| GET | `/api/departments/:id/staff` | ADMIN | Nhân sự khoa |
| POST | `/api/departments/:id/staff` | ADMIN | `{ "userId": 5 }` gán vào khoa |
| GET | `/api/admin/stats/overview` | [CUT] ADMIN | Thẻ số liệu trang chủ admin |

> [CUT: out of scope for this delivery] The club approval endpoints above are
> not delivered; demo clubs come from seed.

### 3.8. Chủ đề, theo dõi, thông báo (đã triển khai ở `/api/v1`)

| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| GET | `/api/v1/tags` | công khai | Danh sách chủ đề + `eventCount` (chỉ sự kiện công khai) |
| GET | `/api/v1/departments` | công khai | Khoa để theo dõi |
| GET | `/api/v1/clubs` | công khai | CLB để theo dõi (đã phân trang) |
| GET | `/api/v1/events?tag=<slug>` | công khai | Lọc danh sách/lịch theo chủ đề; slug lạ → danh sách rỗng |
| GET | `/api/v1/me/follows` | đăng nhập | `{ tags, clubs, departments }` đang theo dõi |
| PUT/DELETE | `/api/v1/me/tags/:tagId` | đăng nhập | Theo dõi / bỏ theo dõi (idempotent) |
| PUT/DELETE | `/api/v1/me/units/:type/:id` | đăng nhập | `type` = `club` hoặc `department` (idempotent) |
| GET | `/api/v1/me/notifications` | đăng nhập | Feed tính tại thời điểm đọc, xem ADR 003 |
| POST | `/api/v1/me/notifications/seen` | đăng nhập | Đặt `notifications_seen_at = now` |
| GET/PATCH | `/api/v1/me/settings/notifications` | đăng nhập | `reminderHoursBefore` 1..72 (mặc định 24), `reminderRepeats` 0..3, `notifyNewEvents`, `notifyChanges` |
| POST | `/api/v1/events/:id/reschedule` | quản lý sự kiện/ADMIN | `{ startTime, endTime?, location? }`; chỉ trước giờ bắt đầu, không sớm hơn hạn đăng ký; ghi `event_changes` |
| GET/POST/PATCH/DELETE | `/api/v1/admin/tags...` | ADMIN | Tạo/đổi tên/xoá chủ đề; xoá bị chặn khi còn dùng (`TAG_IN_USE`) |

`GET /me/notifications` trả về:

```json
{
  "data": {
    "newEvents": [ { "id": 12, "name": "…", "organizer": { "club": { "name": "…" } } } ],
    "changes":   [ { "id": 3, "type": "RESCHEDULED", "oldStart": "…", "newStart": "…",
                     "event": { "id": 5, "name": "…" } } ],
    "reminders": [ { "registrationId": 40, "reminderNumber": 2, "dueAt": "…",
                     "startsInMs": 10800000, "event": { "id": 5, "name": "…" } } ],
    "unreadCount": 2,
    "seenAt": "…",
    "settings": { "reminderHoursBefore": 24, "reminderRepeats": 0,
                  "notifyNewEvents": true, "notifyChanges": true }
  }
}
```

`unreadCount` = `newEvents.length + changes.length`; nhắc lịch không cộng vào badge.
`ApiEvent` có thêm `tags: [{ id, name, slug }]`; `GET /api/v1/events/:id` có thêm
`changes` (tối đa 3 dòng mới nhất) cho banner huỷ/dời.

---

## 4. Socket.IO [CUT: out of scope for this delivery]

- **Auth:** `io(url, { auth: { token: accessToken } })`, sai token → chặn ở middleware handshake.
- **Rooms:** FE tự `emit('join:event', eventId)` khi mở dashboard; server xác minh quyền organizer.
- **Client → server:** `join:event`, `leave:event`.
- **Server → client:**

| Event | Payload | FE dùng ở |
|---|---|---|
| `event:stats` | object như `/stats` | Dashboard BTC nhảy số khi có đăng ký/check-in |
| `checkin:created` | `{ name, studentId, checkedInAt }` | Dòng "vừa điểm danh" trượt vào |
| `registration:waitlist_promoted` | `{ registrationId, eventId, eventName }` | Toast cho người được lên từ waitlist |

> Bao giờ API chưa có socket thì dashboard dùng **polling 10s** — FE viết tách một hook
> `useEventStats` để đổi nguồn dữ liệu không phải sửa component.

---

## 5. Mã lỗi

| HTTP | Code | FE xử lý |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Highlight field theo `details[].path` |
| 401 | `UNAUTHENTICATED` / `TOKEN_EXPIRED` / `INVALID_CREDENTIALS` | Clear the stored token and go to `/login`; there is no silent refresh |
| 403 | `FORBIDDEN` | Trang 403 |
| 404 | `NOT_FOUND` | Trang 404 |
| 409 | `EMAIL_TAKEN`, `STUDENT_ID_TAKEN`, `ALREADY_MEMBER`, `ALREADY_REGISTERED` | Lỗi cạnh field / toast |
| 409 | `ALREADY_REGISTERED`, `REGISTRATION_CLOSED`, `EVENT_CANCELLED`, `TICKET_ALREADY_CHECKED_IN` | Toast; refetch `/me/registrations` to get the new waitlist position |
| 404 | `INVALID_QR_TOKEN` | Scanner: red banner, vibrate |
| 409 | `ALREADY_CHECKED_IN`, `REGISTRATION_CANCELLED`, `REGISTRATION_WAITLISTED`, `EVENT_CANCELLED` | Scanner: red banner, vibrate |
| 422 | `STUDENT_PROFILE_MISSING` | Show "attendee has no student profile" |
| 409 | `EVENT_NOT_REGISTRABLE` | LISTED event: the button becomes "Đăng ký tại trang chính thức" |
| 409 | `EVENT_NOT_CHECKABLE` | LISTED event scanned: it never had a ticket, no point is written |
| 409 | `EVENT_NOT_MANAGED` | LISTED event sent to an organizer endpoint (edit/publish/cancel) |
| 429 | `RATE_LIMITED` | Reserved for deferred/deployment rate limiting; not implemented by the API yet |
| 500 | `INTERNAL_ERROR` | Error boundary / toast chung |

---

## 6. Historical frontend route ↔ endpoint matrix (removed UI; reference only)

| Route FE | Màn hình | Endpoint |
|---|---|---|
| `/login`, `/register` | Đăng nhập / Đăng ký | 3.1 |
| `/` | Trang chủ: sự kiện sắp tới, CLB nổi bật | `GET /events?status=PUBLISHED&sort=startTime:asc`, `GET /clubs` |
| `/clubs` | Danh sách CLB | `GET /clubs` |
| `/clubs/:id` | Hồ sơ CLB + nút xin gia nhập | `GET /clubs/:id` |
| `/my-clubs` | CLB của tôi | `GET /me/clubs` |
| `/clubs/:id/manage` | Duyệt đơn, gán chức vụ | 3.2 (`members`, `club-members`) |
| `/events` | Danh sách sự kiện (lọc) | `GET /events` |
| `/events/:id` | Chi tiết + đăng ký | `GET /events/:id`, `POST …/registrations` |
| `/my-tickets` | Vé của tôi (QR) | `GET /me/registrations` |
| `/events/:id/manage` | Sửa sự kiện + dashboard | `GET …/stats`, Socket.IO |
| `/check-in` | Quét QR | `POST /check-in` |
| `/me/points` | Điểm rèn luyện theo học kỳ | 3.6 |
| `/admin/clubs` | Duyệt CLB | 3.7 |
| `/admin/departments` | Khoa & nhân sự | 3.7 |
| `*` | 404 | — |

---

## 7. Việc cần chốt

- [x] **D-AUTH** (token trong body + localStorage) và **D-PERM** (`viewer` trong response) — đã chốt.
- [x] **§0.2** — đã thêm `clubs.status`/`description`/`logo_url`, `events.description`/`cover_url`,
      `student_profiles.class_name`/`department_id`, `registrations.checked_in_by`.
- [x] 10 OQ ở **§0.1** — đã chốt.
- [x] Base path `/api/v1`; Swagger remains at `/api/docs`.
- [x] Auth slice implemented from `docs/plans/slice-2-auth.md`.
- [ ] Confirm endpoint implementation order before the next backend slice.
- [ ] Chạy `prisma migrate dev` khi MySQL lên để xác nhận migration mới replay được từ đầu.

---

## Uploads (added 2026-11-25)

### `POST /uploads`

Uploads one image and returns its public URL. Raw body, not multipart.

| Item | Rule |
| --- | --- |
| Auth | Bearer token, any signed-in account |
| Query `purpose` | `covers` (default), `avatars`, `logos` |
| Query `filename` | Original name, sanitised for the path |
| Body | Raw bytes, `Content-Type` must be `image/jpeg`, `image/png` or `image/webp` |
| Limit | 4 MB |
| Storage path | `{purpose}/{yyyy}/{random}-{name}` |

```json
201 { "data": { "url": "https://…public.blob.vercel-storage.com/covers/2026/abc-photo.png",
               "pathname": "covers/2026/abc-photo.png", "contentType": "image/png", "size": 204800 } }
```

Errors: `UPLOAD_INVALID_TYPE` (400), `UPLOAD_EMPTY` (400), `UPLOAD_TOO_LARGE`
(413), `UPLOAD_NOT_CONFIGURED` (503, missing `BLOB_READ_WRITE_TOKEN`),
`UNAUTHENTICATED` (401).

## Event report and CSV (added 2026-11-25)

Both require the event organizer manager or an admin; both return
`FORBIDDEN` 403 otherwise and `NOT_FOUND` 404 for an unknown event.

### `GET /events/{id}/report`

```json
200 { "data": { "eventId": 137, "eventName": "…", "capacity": 40,
                "registered": 40, "waitlisted": 8, "cancelled": 2,
                "checkedIn": 12, "attendanceRate": 30, "pointsAwarded": 60 } }
```

`registered` counts REGISTERED rows (never CANCELLED), `attendanceRate` is a
whole percentage of registered, `pointsAwarded` sums the point logs written at
check-in.

### `GET /events/{id}/registrations.csv`

`Content-Type: text/csv; charset=utf-8`, header row
`Họ tên,MSSV,Email,Trạng thái,Đăng ký lúc,Điểm danh lúc`, UTF-8 BOM so Excel
reads the diacritics, one row per registration ordered by `created_at`.
Status labels: `Đã đăng ký`, `Danh sách chờ`, `Đã huỷ`.

## Profile and password (added 2026-11-25)

### `PATCH /auth/profile` (auth)

Body `{ "name"?: string, "phone"?: string | null }`; name 2–120 characters,
phone 10 digits or empty. Email, MSSV and role are immutable here. Returns
`200 { "data": User }` like `GET /auth/me`.

### `POST /auth/password` (auth)

Body `{ "currentPassword": string, "newPassword": string }` (new ≥ 8) → `204`.
Wrong current password → `401 INVALID_CREDENTIALS`.


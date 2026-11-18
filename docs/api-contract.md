# UITivity — API Contract (FE ⇄ BE)

> **Trạng thái:** đã chốt 2026-10-29 (FE duyệt; B đọc lại trước khi viết API).
> **Cập nhật:** 2026-10-29 (skeleton note 2026-11-16)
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
| OQ-10 chống trùng lịch | **Giữ.** Logic tầng API, không đổi schema | Popup cảnh báo khi đăng ký trùng giờ, có nút "Vẫn đăng ký" (§3.5) |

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
| Base URL | `/api` (dev: Vite proxy `/api` → `http://localhost:3000`) |
| Versioning | Không version ở path (đồ án nhỏ). Nếu cần, dành chỗ `/api/v1` |
| Content-Type | `application/json` |
| Auth | `Authorization: Bearer <accessToken>`. Access TTL 15m, refresh TTL 7d |
| Envelope thành công | `{ "data": <payload> }`, thêm `"meta"` khi có phân trang |
| Envelope lỗi | `{ "error": { "code": "STRING_CODE", "message": "…", "details": [...] } }` |
| Phân trang | `?page=1&limit=20` → `meta: { page, limit, total, totalPages }` |
| Sắp xếp | `?sort=startTime:asc` (mặc định `startTime:asc` cho events) |
| Thời gian | ISO 8601 UTC (`2026-10-15T08:00:00.000Z`) — FE tự đổi sang giờ VN khi hiển thị |
| ID | Int |
| Swagger | `/api/docs` |
| Health | `GET /api/health` → `{ "data": { "ok": true } }` |

**D-AUTH (đã chốt):** trả cả `accessToken` + `refreshToken` trong body, FE giữ ở
`localStorage`. Lý do: FE deploy Vercel + API domain khác → cookie `httpOnly` phải cấu hình
`SameSite=None; Secure` + CORS credentials, dễ vỡ ở tuần 1. Đánh đổi: kém an toàn hơn cookie
(XSS đọc được token) — chấp nhận được với đồ án. Nếu B muốn chuẩn hơn thì chuyển refresh sang cookie,
FE chỉ cần sửa 1 chỗ trong API client.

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

| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| POST | `/api/auth/register` | public | Đăng ký (email + MSSV) |
| POST | `/api/auth/login` | public | Đăng nhập |
| POST | `/api/auth/refresh` | public (cần refreshToken) | Lấy access token mới |
| POST | `/api/auth/logout` | đã đăng nhập | Thu hồi refresh token |
| GET | `/api/auth/me` | đã đăng nhập | User hiện tại + hồ sơ SV |

`POST /api/auth/register`

```jsonc
// request
{ "name": "Nguyễn Văn A", "email": "a@uit.edu.vn", "password": "secret123",
  "phone": "0901234567", "studentId": "22520001" }
// 201
{ "data": { "user": { "id": 1, "name": "…", "email": "…", "role": "STUDENT" },
            "accessToken": "…", "refreshToken": "…" } }
// 409: EMAIL_TAKEN | STUDENT_ID_TAKEN ; 422: VALIDATION_ERROR
```

`GET /api/auth/me`

```jsonc
{ "data": { "id": 1, "name": "…", "email": "…", "phone": "…", "role": "STUDENT",
            "studentProfile": { "studentId": "22520001", "className": "KTMT2022",
                                "department": { "id": 2, "name": "Khoa Khoa học Máy tính" } } } }
```

### 3.2. Clubs

| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| GET | `/api/clubs` | public | Danh sách + tìm kiếm |
| GET | `/api/clubs/:id` | public | Hồ sơ CLB + `viewer` |
| POST | `/api/clubs` | STUDENT+ | Gửi đăng ký mở CLB (→ `PENDING`) |
| PATCH | `/api/clubs/:id` | OWNER/ADMIN | Sửa hồ sơ CLB |
| GET | `/api/clubs/:id/members` | public/OWNER | Thành viên; OWNER xem được `PENDING` |
| POST | `/api/clubs/:id/join-requests` | STUDENT | Xin gia nhập (→ `PENDING`) |
| PATCH | `/api/club-members/:id` | OWNER/OFFICER | Duyệt / từ chối / đổi chức vụ |
| DELETE | `/api/club-members/:id` | chính chủ/OWNER | Rời CLB / xoá thành viên |
| GET | `/api/me/clubs` | đã đăng nhập | CLB tôi tham gia (dựng menu "CLB của tôi") |

`GET /api/clubs?search=&status=APPROVED&page=1&limit=20`

```jsonc
{ "data": [ { "id": 3, "name": "CLB Lập trình UIT", "logoUrl": "…",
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

`POST /api/clubs/:id/join-requests` → `201 { "data": { "id": 12, "status": "PENDING" } }`
→ `409 ALREADY_MEMBER` nếu đã `PENDING`/`ACTIVE`.

`PATCH /api/club-members/:id`
```jsonc
{ "action": "APPROVE" }                                  // PENDING → ACTIVE, set joinedAt
{ "action": "REJECT" }                                   // PENDING → LEFT
{ "action": "SET_POSITION", "position": "OFFICER" }      // OWNER mới được đổi
```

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
| GET | `/api/events/:id/stats` | organizer | Số liệu dashboard (§3.6) |

`GET /api/events?search=&status=PUBLISHED&clubId=3&from=&to=&mine=&page=&limit=&sort=`

```jsonc
{ "data": [ { "id": 10, "name": "Workshop Git", "status": "PUBLISHED",
              "organizer": { "type": "CLUB", "id": 3, "name": "CLB Lập trình UIT" },
              "startTime": "…", "endTime": "…", "location": "…",
              "trainingPoints": 5, "capacity": 100,
              "registeredCount": 87, "seatsLeft": 13, "isFull": false,
              "coverUrl": "…" } ],
  "meta": { "page": 1, "limit": 20, "total": 17, "totalPages": 1 } }
```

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

### 3.4. Đăng ký & vé

| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| POST | `/api/events/:id/registrations` | STUDENT | Đăng ký (tự waitlist nếu đầy) |
| GET | `/api/me/registrations` | đã đăng nhập | Vé của tôi (`scope=upcoming\|past`) |
| GET | `/api/registrations/:id` | chính chủ | Chi tiết + `qrToken` |
| DELETE | `/api/registrations/:id` | chính chủ | Hủy đăng ký |

**Registration uniqueness:** a missing `(user_id, event_id)` row is created. A
`CANCELLED` row is reused, with a fresh QR token for `REGISTERED`, a reset
`createdAt`/`checkedInAt`, and `checkedInBy = null`; `WAITLISTED` keeps
`qrToken = null`. An active or checked-in registration returns
`409 ALREADY_REGISTERED`, as does a concurrent unique-index race (`P2002`).
The unique index does not limit different students: capacity check and event
row lock must share a transaction, and cancellation promotes the oldest
waitlisted row in that transaction.

`POST /api/events/:id/registrations`

```jsonc
// 201 — còn slot
{ "data": { "id": 88, "status": "REGISTERED", "qrToken": "eyJ…", "waitlistPosition": null } }
// 201 — hết slot, vào waitlist
{ "data": { "id": 89, "status": "WAITLISTED", "qrToken": null, "waitlistPosition": 5 } }
// 409 EVENT_FULL_AND_WAITLIST_CLOSED | ALREADY_REGISTERED | REGISTRATION_CLOSED
// 409 SCHEDULE_CONFLICT  (OQ-10) — FE hiện popup, cho phép gửi lại với force=true
{ "error": { "code": "SCHEDULE_CONFLICT", "message": "Trùng giờ với 1 sự kiện đã đăng ký",
  "details": [ { "eventId": 12, "name": "Talkshow AI", "startTime": "…", "endTime": "…" } ] } }
```

`GET /api/me/registrations?scope=upcoming`

```jsonc
{ "data": [ { "id": 88, "status": "REGISTERED", "checkedInAt": null,
              "qrToken": "eyJ…",   // null khi WAITLISTED/CANCELLED
              "event": { "id": 10, "name": "…", "startTime": "…", "location": "…",
                         "trainingPoints": 5, "organizer": { "name": "…" } } } ] }
```

> **FE:** `qrToken` render bằng `qrcode.react` cạnh giờ/địa điểm. Vé `WAITLISTED` không hiện QR mà
> hiện "Vị trí chờ #5".

### 3.5. Check-in & bảng điều khiển

| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| POST | `/api/check-in` | STAFF/organizer | Quét QR điểm danh |
| GET | `/api/events/:id/stats` | organizer | Số liệu hiện tại |

`POST /api/check-in` — body `{ "qrToken": "eyJ…" }`

```jsonc
// 200
{ "data": { "registrationId": 88, "checkedInAt": "…", "pointsAwarded": 5,
            "attendee": { "id": 1, "name": "Nguyễn Văn A", "studentId": "22520001",
                          "className": "KTMT2022" },
            "event": { "id": 10, "name": "Workshop Git" } } }
// 409 INVALID_QR_TOKEN | ALREADY_CHECKED_IN | WRONG_EVENT | REGISTRATION_CANCELLED
```

> **FE (scanner):** dùng `html5-qrcode`, gọi `/api/check-in` mỗi lần decode, **khoá 2s** chống quét
> trùng 1 vé, hiện kết quả to + tiếng "bíp" (Web Audio, không cần file mp3).

`GET /api/events/:id/stats`

```jsonc
{ "data": { "capacity": 100, "registeredCount": 87, "waitlistCount": 4,
            "checkedInCount": 61, "cancelledCount": 3, "checkedInPercent": 61.0,
            "recentCheckIns": [ { "name": "…", "studentId": "…", "checkedInAt": "…" } ] } }
```

### 3.6. Điểm rèn luyện

| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| GET | `/api/me/training-points` | đã đăng nhập | Lịch sử điểm (lọc học kỳ) |
| GET | `/api/me/training-points/semesters` | đã đăng nhập | Danh sách học kỳ có dữ liệu |

```jsonc
// GET /api/me/training-points?semester=2024-1
{ "data": { "semester": "2024-1", "totalPoints": 25,
            "logs": [ { "id": 5, "points": 5, "createdAt": "…",
                        "event": { "id": 10, "name": "…", "startTime": "…" } } ] } }
// GET /api/me/training-points/semesters
{ "data": [ { "semester": "2024-1", "label": "HK1 2024–2025", "totalPoints": 25 },
            { "semester": "2023-2", "label": "HK2 2023–2024", "totalPoints": 30 } ] }
```

### 3.7. Admin

| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| GET | `/api/admin/clubs?status=PENDING` | ADMIN | Đơn đăng ký mở CLB |
| PATCH | `/api/admin/clubs/:id` | ADMIN | `{ "action": "APPROVE" \| "REJECT" }` |
| GET | `/api/departments` | đã đăng nhập | Danh sách khoa |
| POST | `/api/departments` | ADMIN | Tạo khoa |
| GET | `/api/departments/:id/staff` | ADMIN | Nhân sự khoa |
| POST | `/api/departments/:id/staff` | ADMIN | `{ "userId": 5 }` gán vào khoa |
| GET | `/api/admin/stats/overview` | ADMIN | Thẻ số liệu trang chủ admin |

> `clubs.status` đã có (§0.2) nên 2 endpoint duyệt CLB giữ nguyên.

---

## 4. Socket.IO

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
| 401 | `UNAUTHENTICATED` / `TOKEN_EXPIRED` | Silent refresh, fail → về `/login` |
| 403 | `FORBIDDEN` | Trang 403 |
| 404 | `NOT_FOUND` | Trang 404 |
| 409 | `EMAIL_TAKEN`, `STUDENT_ID_TAKEN`, `ALREADY_MEMBER`, `ALREADY_REGISTERED` | Lỗi cạnh field / toast |
| 409 | `EVENT_FULL_AND_WAITLIST_CLOSED`, `REGISTRATION_CLOSED`, `SCHEDULE_CONFLICT` | Toast + dialog riêng cho `SCHEDULE_CONFLICT` |
| 409 | `INVALID_QR_TOKEN`, `ALREADY_CHECKED_IN`, `WRONG_EVENT` | Màn scanner: banner đỏ, rung |
| 429 | `RATE_LIMITED` | Toast "chậm lại chút" |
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
- [x] Base path `/api` (không phải `/api/v1`) → không đụng `/api/docs`.
- [ ] Confirm endpoint implementation order before each backend slice. Auth is
      planned in `docs/plans/slice-2-auth.md` and awaits approval.
- [ ] Chạy `prisma migrate dev` khi MySQL lên để xác nhận migration mới replay được từ đầu.

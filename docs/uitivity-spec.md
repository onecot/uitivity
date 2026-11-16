# UITivity — Project Spec (bản hiện hành)

> **Trạng thái:** schema đã chốt, đủ 10 bảng — tiếp theo là Express API.
> **Cập nhật:** 2026-10-29
> **ERD gốc:** https://drive.google.com/file/d/1fq4m4XkzUZtN8gMSINtp7Xgk2y9Ylc5q/view?usp=sharing
> **API contract:** `docs/api-contract.md` (endpoint + shape JSON, FE và BE cùng bám vào đây)

> **Lưu ý:** `project spec.md` và `project features.md` là bản cũ, đã lệch với ERD hiện tại
> (bản cũ có `club_categories`, `tags`, `notifications`; ERD mới thay bằng `departments`,
> `organizers`, `student_profiles`, `department_staff`). File này là bản chuẩn.

---

## 1. Mô tả

UITivity gom mọi CLB và sự kiện của UIT về một chỗ. Sinh viên tìm CLB, xin gia nhập, đăng ký sự kiện,
nhận vé có mã QR. Ban tổ chức quét QR ở cửa để điểm danh, điểm rèn luyện cộng tự động sau check-in.

Hệ thống thay thế Facebook post + Google Forms rời rạc bằng một hệ thống duy nhất cho quản lý CLB,
đăng ký sự kiện, check-in QR và điểm rèn luyện.

---

## 2. Tech stack

| Tầng | Công nghệ |
|---|---|
| DB | MySQL 8 |
| ORM | Prisma 7 (datasource config qua `prisma.config.ts`, driver adapter `@prisma/adapter-mariadb`) |
| API | Node.js + Express + Zod + JWT |
| Frontend | React + Vite + React Router + Tailwind, `fetch`/`axios`, `qrcode.react` + `html5-qrcode`, `socket.io-client` |
| Real-time | Socket.IO |
| Test | Jest + Supertest |
| Docs | Swagger tại `/api/docs` |
| Repo | Monorepo, npm workspaces (`apps/api`, `apps/web`) |
| Deploy | Docker cho API, FE trên Vercel/Netlify, DB managed |

> FE chốt thêm: **không** dùng UI kit ở giai đoạn đầu (dựng component tự viết trên Tailwind), chỉ
> thêm nếu thiếu thời gian. Trong lúc API chưa xong, FE chạy **MSW mock theo `docs/api-contract.md`**.

---

## 3. Roles

| Role | Quyền |
|---|---|
| `STUDENT` | Xem CLB/sự kiện, xin gia nhập, đăng ký sự kiện, xem vé QR, xem điểm rèn luyện |
| `STAFF` | Đứng tổ chức sự kiện, quét QR check-in |
| `ADMIN` | Quản lý khoa, duyệt CLB, cấu hình điểm rèn luyện, xem thống kê |

### 3.1. Phân biệt `role` và chức vụ trong CLB

Đây là **hai khái niệm khác nhau**, cần giữ tách bạch:

- `users.role` — quyền toàn hệ thống. `ADMIN` duyệt CLB được, `STUDENT` không.
- `club_members.status` — tình trạng tham gia CLB của **một người cụ thể**.
- `club_members.position` — chức vụ trong CLB (`MEMBER`/`OFFICER`/`OWNER`), **không** cấp quyền
  hệ thống. Chỉ dùng để quyết định ai được duyệt đơn / sửa hồ sơ CLB / tạo sự kiện của CLB đó.

Một người có thể là `STUDENT` ở `users.role` nhưng vẫn là `OWNER` của một CLB.
Khi gán quyền phải kiểm tra `role` **và** `club_members.position`, không dùng `status` để suy ra quyền.

> **Đã chốt (OQ-05):** có phân cấp chức vụ. `position` thêm vào `club_members`.
> API trả `viewer.canManage` để FE không phải tự suy quyền.

---

## 4. Database

MySQL 8, quản lý bằng Prisma 7. Quy ước: cột và bảng viết `snake_case`, model trong Prisma viết
`PascalCase` rồi dùng `@@map` / `@map` để map sang tên SQL thật.

**10 bảng:**

| Bảng | Mục đích |
|---|---|
| `users` | Tài khoản đăng nhập |
| `student_profiles` | Hồ sơ sinh viên (mã SV), tách khỏi `users` |
| `clubs` | Câu lạc bộ sinh viên |
| `departments` | Khoa |
| `department_staff` | Nhân viên/GV thuộc khoa |
| `organizers` | Chủ thể tổ chức sự kiện: user / CLB / khoa |
| `club_members` | Thành viên CLB |
| `events` | Sự kiện |
| `registrations` | Đăng ký sự kiện + vé QR + check-in |
| `training_point_logs` | Lịch sử cộng điểm rèn luyện |

### 4.1. Cấu trúc chi tiết

**`users`**
| PK | Cột | Kiểu | Ghi chú |
|---|---|---|---|
| PK | `id` | Int | auto increment |
| | `name` | VarChar(191) | |
| | `email` | VarChar(191) | **unique** |
| | `password_hash` | VarChar(255) | bcrypt |
| | `phone` | VarChar(10), nullable | **không unique** — tránh chặn oan khi 2 người dùng chung số |
| | `role` | Enum(`STUDENT`,`STAFF`,`ADMIN`) | default `STUDENT` |
| | `created_at` | DateTime | |

**`student_profiles`**
| PK | Cột | Kiểu | Ghi chú |
|---|---|---|---|
| PK/FK | `user_id` | Int | → `users.id`, quan hệ 1-1, xoá user → xoá hồ sơ |
| | `student_id` | VarChar(20) | **unique**, bắt buộc (OQ-01) |
| | `class_name` | VarChar(50), nullable | lớp sinh hoạt — dùng in danh sách điểm danh |
| FK | `department_id` | Int, nullable | → `departments.id` (OQ-07) |

**`clubs`**
| PK | Cột | Kiểu | Ghi chú |
|---|---|---|---|
| PK | `id` | Int | |
| | `name` | VarChar(191) | |
| | `description` | Text, nullable | |
| | `logo_url` | VarChar(500), nullable | |
| | `status` | Enum(`PENDING`,`APPROVED`,`REJECTED`) | default **`PENDING`** — admin duyệt |
| | `created_at` | DateTime | |

Ràng buộc nghiệp vụ: chỉ CLB `APPROVED` mới hiện trong danh sách công khai và mới được tạo sự kiện.

**`departments`**: `id`, `name`, `created_at`

**`department_staff`**: `user_id` → `users.id`, `department_id` → `departments.id`,
khóa chính composite `(user_id, department_id)`

**`organizers`**
| PK | Cột | Kiểu | Ghi chú |
|---|---|---|---|
| PK | `id` | Int | |
| | `type` | Enum(`USER`,`CLUB`,`DEPARTMENT`) | |
| FK | `user_id` | Int, nullable | → `users.id` |
| FK | `club_id` | Int, nullable | → `clubs.id`, xoá CLB → xoá organizer |
| FK | `department_id` | Int, nullable | → `departments.id` |
| | `created_at` | DateTime | |

OQ-06: cả 3 FK đều nullable nên DB không chặn được dữ liệu sai (`type='CLUB'` mà `club_id` NULL).
**Chốt:** validate ở tầng service — đúng 1 FK có giá trị và khớp `type`. API luôn trả
`organizer: { type, id, name }` để FE không phụ thuộc shape DB.

**`club_members`**
| PK | Cột | Kiểu | Ghi chú |
|---|---|---|---|
| PK | `id` | Int | |
| FK | `user_id` | Int | → `users.id` |
| FK | `club_id` | Int | → `clubs.id` |
| | `status` | Enum(`PENDING`,`ACTIVE`,`LEFT`) | default **`PENDING`** |
| | `position` | Enum(`MEMBER`,`OFFICER`,`OWNER`) | default `MEMBER` (OQ-05) |
| | `joined_at` | DateTime, nullable | set khi officer duyệt |
| | `left_at` | DateTime, nullable | set khi rời CLB |

Ràng buộc: **unique `(user_id, club_id)`** — chặn join 1 CLB 2 lần.
Xóa CLB → xóa luôn `club_members` (`ON DELETE CASCADE`).

**`events`**
| PK | Cột | Kiểu | Ghi chú |
|---|---|---|---|
| PK | `id` | Int | |
| | `name` | VarChar(191) | |
| | `description` | Text, nullable | |
| | `cover_url` | VarChar(500), nullable | |
| FK | `organizer_id` | Int | → `organizers.id` |
| | `status` | Enum(`DRAFT`,`PUBLISHED`,`ONGOING`,`ENDED`,`CANCELLED`) | default `DRAFT` |
| | `speaker` | VarChar(191), nullable | tên người diễn giả nhập tay (OQ-04) |
| | `start_time` | DateTime | **index** — truy vấn sự kiện theo khoảng thời gian |
| | `end_time` | DateTime | |
| | `location` | VarChar(191) | |
| | `training_points` | Int | điểm cộng khi check-in |
| | `capacity` | Int | số slot tối đa |
| | `registration_deadline` | DateTime | |
| | `created_at` | DateTime | |

**`registrations`**
| PK | Cột | Kiểu | Ghi chú |
|---|---|---|---|
| PK | `id` | Int | |
| FK | `user_id` | Int | → `users.id` |
| FK | `event_id` | Int | → `events.id` |
| | `status` | Enum(`REGISTERED`,`WAITLISTED`,`CANCELLED`) | default `REGISTERED` (OQ-02) |
| | `qr_token` | VarChar(255), unique, nullable | null khi `WAITLISTED`/`CANCELLED` |
| | `checked_in_at` | DateTime, nullable | **nguồn sự thật duy nhất** của "đã điểm danh" |
| FK | `checked_in_by` | Int, nullable | → `users.id`, ai đã quét vé (OQ-09) |
| | `created_at` | DateTime | |

**Constraint:** unique `(user_id, event_id)` permits one row per student per event.
Re-registering after `CANCELLED` updates that row: set `REGISTERED` or `WAITLISTED`,
generate a new `qr_token` only for `REGISTERED` (NULL when waitlisted), and reset
`created_at`, `checked_in_at`, and `checked_in_by`. An existing `REGISTERED` or
`WAITLISTED` row, including one already checked in, returns 409. If concurrent
requests from the same user cause Prisma `P2002`, the API also returns 409.
Trade-off: cancellation/re-registration history is discarded.

This unique index **does not enforce capacity**. In one transaction, the service
locks the event with `SELECT ... FOR UPDATE`, counts `REGISTERED` tickets (including
checked-in tickets), then chooses `REGISTERED` or `WAITLISTED`. Cancelling a
`REGISTERED` ticket promotes the oldest waitlisted row in the same transaction.

Index `(event_id, status)` supports organizer counts for registrations/check-ins.
`qr_token` is nullable: MySQL permits multiple NULLs in a unique index.

**`training_point_logs`**
| PK | Cột | Kiểu | Ghi chú |
|---|---|---|---|
| PK | `id` | Int | |
| FK | `student_id` | VarChar(20) | → `student_profiles.student_id` |
| FK | `event_id` | Int | → `events.id` |
| | `points` | Int | |
| | `created_at` | DateTime | |
| | `semester` | VarChar(10) | format `"2024-1"` (OQ-03) |

Ràng buộc: **unique `(student_id, event_id)`** — một sự kiện chỉ cộng điểm 1 lần, kể cả khi
endpoint check-in bị gọi 2 lần.

> **Luật cộng điểm:** `events.training_points` là giá trị *cấu hình*. Khi check-in thành công,
> copy giá trị đó vào `training_point_logs.points`. Tách 2 bảng là cố ý để khi admin đổi điểm của
> sự kiện sau này, lịch sử điểm đã cấp không bị thay đổi theo. **Không coi 2 cột này là dữ liệu trùng.**
> `semester` lấy theo `events.start_time` tại thời điểm check-in, không phải thời điểm bấm nút.

---

## 5. Index đã chốt

| Bảng | Index | Lý do |
|---|---|---|
| `users` | unique `email` | đăng nhập bằng email |
| `student_profiles` | unique `student_id` | tra cứu theo mã SV; FK đích của `training_point_logs` |
| `club_members` | unique `(user_id, club_id)` | chặn join trùng |
| `club_members` | `(user_id, status)` | dựng menu "CLB của tôi" |
| `registrations` | unique `(user_id, event_id)` | chặn đăng ký trùng |
| `registrations` | unique `qr_token` | vé QR không trùng + tra vé lúc check-in |
| `registrations` | `(event_id, status)` | dashboard BTC đếm đăng ký/check-in |
| `events` | `(start_time)` | sắp xếp/lọc sự kiện theo thời gian |
| `events` | `(organizer_id, status)` | danh sách "sự kiện của tôi" + lọc trạng thái |
| `training_point_logs` | unique `(student_id, event_id)` | chặn cộng điểm 2 lần |
| `training_point_logs` | `(semester)` | lọc báo cáo theo học kỳ |

**Nguyên tắc:** chỉ thêm index khi đã biết câu query nào dùng tới. Thêm thừa làm chậm
`INSERT`/`UPDATE` và tốn ổ cứng. Mỗi index phải trả lời được "lệnh query nào cần nó".

---

## 6. Luồng chính (demo)

Tạo CLB → duyệt → tạo sự kiện → sinh viên đăng ký (đầy slot → waitlist) → có người hủy →
người đầu waitlist được lên → quét QR check-in → dashboard nhảy số → điểm rèn luyện cộng →
xuất báo cáo.

---

## 7. Rủi ro kỹ thuật

| Rủi ro | Cách chặn |
|---|---|
| Quét QR trên điện thoại cần HTTPS | deploy HTTPS ngay tuần 1, không để cuối |
| Vượt capacity khi nhiều người đăng ký cùng lúc | transaction + row lock khi kiểm tra slot; unique `(user_id, event_id)` là lưới an toàn cuối |
| QR bị sao chép | token ký, gắn `event_id`, dùng 1 lần (`checked_in_at` khác null là đã dùng) |
| Demo trống | seed script: 5-6 CLB, 15+ sự kiện, 50+ user giả |
| Scope phình | ăn P1 xong mới đụng P2 |
| Schema chưa có field → trang FE trắng | đã rà trước khi viết FE, xem §8.2 |

---

## 8. Quyết định đã chốt (2026-10-29)

### 8.1. Trả lời Open Questions

| OQ | Quyết định | Ghi chú triển khai |
|---|---|---|
| OQ-01 `student_id` unique | **Unique + bắt buộc** | `training_point_logs.student_id` trỏ tới cột này; MySQL + Prisma đều đòi index unique |
| OQ-02 `attended` | **Bỏ `attended`**, suy ra từ `checked_in_at != null` | Một nguồn sự thật cho "đã điểm danh" |
| OQ-03 `semester` | **`"2024-1"`** (năm bắt đầu – học kỳ), `VarChar(10)` | Không tách `year`/`term`; FE tự ghép nhãn |
| OQ-04 `speaker` | **String nhập tay**, VarChar(191) nullable | Khách mời ngoài UIT không có tài khoản |
| OQ-05 chức vụ CLB | **Thêm `club_members.position`** `MEMBER/OFFICER/OWNER`, default `MEMBER` | Kèm `viewer.canManage` ở API |
| OQ-06 `organizers` | **Giữ bảng**, 3 FK nullable, validate ở service | API trả object chuẩn hoá `{ type, id, name }` |
| OQ-07 khoa của SV | **Thêm `student_profiles.department_id`** nullable | Mở đường lọc "sự kiện của khoa em" (P2) |
| OQ-08 quy ước enum | **SCREAMING_SNAKE_CASE cho tất cả** | Bỏ `@map` chữ thường ở `events.status`, `registrations.status`, `organizer.type` |
| OQ-09 ai quét vé | **Thêm `registrations.checked_in_by`** nullable → `users.id` | Dashboard có cột "Điểm danh bởi" |
| OQ-10 chống trùng lịch | **Giữ**, xử lý ở tầng API | Trả `409 SCHEDULE_CONFLICT` + danh sách sự kiện trùng; FE cho phép gửi lại `force=true` |

### 8.2. Field bổ sung ngoài ERD gốc

Thêm vì FE không dựng được trang nếu thiếu:

| Bảng | Field | Dùng cho |
|---|---|---|
| `clubs` | `status`, `description`, `logo_url` | trang duyệt CLB (MUST #2), hồ sơ CLB, card danh sách |
| `events` | `description`, `cover_url` | trang chi tiết sự kiện, card sự kiện |
| `student_profiles` | `class_name`, `department_id` | danh sách điểm danh, hồ sơ SV |
| `registrations` | `checked_in_by` | truy vết điểm danh |
| `training_point_logs` | unique `(student_id, event_id)` | chặn cộng điểm 2 lần |

### 8.3. Quy ước API (chi tiết ở `docs/api-contract.md`)

- Base `/api` (không version ở path) để không đụng `/api/docs`.
- Envelope: `{ data }` / `{ error: { code, message, details } }`.
- Auth: access token 15m + refresh 7d, trả trong body; FE lưu `localStorage` (đánh đổi đã chấp nhận).
- Mọi response `club`/`event` trả kèm `viewer` (`canManage`, `canRegister`, `myMembership`,
  `myRegistration`) thay vì để FE tự suy quyền.

---

## 9. Trạng thái công việc

- [x] Chốt tech stack, khởi tạo monorepo
- [x] Dựng Prisma 7 + MySQL, config chạy được (`prisma.config.ts`, driver adapter)
- [x] Viết `users`, `clubs`, `club_members` + migration
- [x] Sửa default `club_members.status` về `PENDING`
- [x] Chốt 10 Open Questions (§8.1) + bổ sung field FE cần (§8.2)
- [x] Chốt API contract (`docs/api-contract.md`)
- [x] Viết đủ 10 bảng trong `schema.prisma` + migration `20261029120000_full_schema_and_oq_decisions`
- [ ] Chạy `prisma migrate dev` khi MySQL lên để xác nhận migration replay được từ đầu
- [ ] Seed script
- [ ] Express server + auth
- [ ] Swagger
- [ ] React frontend (khung app → UI kit → 3 vertical slice, xem lộ trình ở `docs/api-contract.md` §6)

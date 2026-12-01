> Status: this file documents the **destructive demo reset** (`npm run db:seed`).
> The database used for the release holds the real dataset described in
> [release-notes.md](release-notes.md): 23 managed events with Blob media,
> 20 clubs and 60 student accounts. Running the seed replaces that
> data with the mock set below.

# Seed Data Spec

> **Mục đích:** dữ liệu demo cố định, đủ để chạy hết luồng chính (§6) mà không phải nhập tay.
> **Who uses it:** the author of `backend/prisma/seed.ts`. Every seeded row must
> satisfy `backend/prisma/schema.prisma` and the locked decisions in `AGENTS.md`.

---

## 1. Nguyên tắc

- **Ngày tương đối**, không hard-code: `startTime = now + N ngày`. Nhờ vậy demo tháng nào cũng còn
  sự kiện sắp tới, không bị "toàn sự kiện đã kết thúc".
- **Id cố định** cho 3 tài khoản demo và các bản ghi chính, để kịch bản demo viết theo id.
- **Idempotent:** chạy lại seed không nhân đôi dữ liệu — xoá theo thứ tự FK rồi tạo lại, hoặc `upsert`
  theo unique key.
- Không dùng thông tin người thật. Email theo pattern `@uit.edu.vn` giả lập.
- Every `student_profiles.student_id` is exactly eight digits (`^\d{8}$`).
- Password comes from the `SEED_DEMO_PASSWORD` environment variable, hashed once
  with bcrypt cost 10 and reused for all 53 users. It is never committed and
  never printed.

---

## 2. Tài khoản demo

All three accounts use the password from `SEED_DEMO_PASSWORD`.

| id | Email | Role | Dùng để demo |
|---|---|---|---|
| 1 | `student@uit.edu.vn` | `STUDENT` | Luồng sinh viên: join CLB, đăng ký, vé QR, điểm |
| 2 | `staff@uit.edu.vn` | `STAFF` | Quét QR check-in |
| 3 | `admin@uit.edu.vn` | `ADMIN` | Duyệt CLB, khoa |

**Hồ sơ sinh viên của id 1:** `student_id = "25521234"`, `class_name = "KTPM2025"`,
`department_id = 1`.

**50 sinh viên giả:** `sv001@uit.edu.vn` … `sv050@uit.edu.vn`, MSSV 8 số sinh tự động,
đầu số xoay vòng `2552` / `2556` / `2652` / `2656` (13/13/13/12) và 4 số cuối
deterministic từ `mssvFor()` trong seed, nên reseed không đổi số.
`class_name` suy ra từ đầu số: `2552`/`2652` → `KTPM2025`/`KTPM2026`, `2556`/`2656` → `KHMT2025`/`KHMT2026`
(map `classNameByPrefix` trong seed). Không cần hồ sơ chi tiết.

**Thành viên CLB:**

- id 1 là `OFFICER` của CLB 1 (`ACTIVE`) — để demo duyệt đơn và tạo sự kiện.
- id 1 là `MEMBER` của CLB 2 (`ACTIVE`).
- 10 sinh viên khác `ACTIVE` ở CLB 1, 3 đơn `PENDING` chờ duyệt.

---

## 3. Khoa

Tên theo danh mục "Khoa - Bộ môn" trên uit.edu.vn (kiểm 2026-11-24).

| id | Tên |
|---|---|
| 1 | Khoa Khoa học Máy tính |
| 2 | Khoa Hệ thống Thông tin |
| 3 | Khoa Mạng máy tính và Truyền thông |
| 4 | Khoa Công nghệ Phần mềm |
| 5 | Khoa Kỹ thuật Máy tính |
| 6 | Khoa Khoa học và Kỹ thuật Thông tin |
| 7 | Phòng Đào tạo Đại học |
| 8 | Phòng Công tác Sinh viên |
| 9 | Phòng Kế hoạch Tài chính |
| 10 | Văn phòng Các chương trình Đặc biệt (OEP) |
| 11 | Phòng Khoa học Công nghệ, Đối ngoại và Sau đại học |
| 12 | Phòng Truyền thông và Tư vấn tuyển sinh |
| 13 | Văn phòng Đảng - Đoàn thể |
| 14 | Phòng Tổ chức - Hành chính |

8 đơn vị 7–14 là phòng/ban thật của UIT, cùng bảng `departments` để có thể gán
quyền quản lý sự kiện như khoa. 6 khoa có `logo_url` trỏ file trong
`frontend/public/khoa/` (`khmt.png`, `httt.png`, `mmtt.png`, `cnpm.png`,
`ktmt.png`, `khkttt.jpg`). Các phòng/văn phòng dùng logo UIT trên Blob;
riêng OEP và Phòng Truyền thông và Tư vấn tuyển sinh có logo riêng.

`department_staff`: id 2 (STAFF) thuộc khoa 1.

---

## 4. CLB (6)

Tên và mô tả lấy từ danh mục CLB - Đội - Nhóm chính thức của UIT.

| id | Tên | Status | Thành viên |
|---|---|---|---|
| 1 | CLB Lập trình Web – WebDev Studios | `APPROVED` | 11 |
| 2 | CS-UIT AI Club | `APPROVED` | 8 |
| 3 | CLB An toàn thông tin UIT (W1 – UIT InSecLab) | `APPROVED` | 6 |
| 4 | UIT Open English Club (OEC) | `APPROVED` | 5 |
| 5 | UIT Media | `APPROVED` | 7 |
| 6 | CLB Sách và Hành động UIT (BAIT) | `PENDING` | 0 |

CLB 6 là đơn chờ duyệt để demo trang `/admin/clubs`. Mỗi CLB có `description` 1–2 câu (không để
trống, vì card và trang chi tiết cần nội dung). Cả 6 CLB đều có `logoUrl`: CLB 3 trỏ tới
site chính thức của CLB (`inseclab.uit.edu.vn`), còn CLB 1–2 và 4–6 trỏ file trong `frontend/public/`.

`organizers`: one `type=CLUB` organizer per club, plus one `type=DEPARTMENT`
organizer for department 1. There is no `type=USER` organizer.

---

## 5. Sự kiện (14)

`N` = số ngày so với lúc chạy seed. `deadline` = `start - 2 ngày`.

| # | Tên | Organizer | Status | N | Capacity | Điểm | Ghi chú |
|---|---|---|---|---|---|---|---|
| 1 | Workshop Git & GitHub | CLB 1 | `PUBLISHED` | +5 | 100 | 5 | Vé QR của id 1 |
| 2 | Talkshow: AI trong học tập | CLB 2 | `PUBLISHED` | +12 | 200 | 4 | |
| 3 | Workshop Kiểm thử phần mềm | CLB 1 | `PUBLISHED` | +20 | 30 | 8 | **Đầy** → waitlist |
| 4 | Ngày hội CLB UIT | Khoa 1 | `ENDED` | −2 | 500 | 6 | Đã kết thúc, có check-in |
| 5 | Seminar: An toàn thông tin | CLB 3 | `PUBLISHED` | +34 | 1 | 4 | Còn đúng 1 chỗ |
| 6 | Lớp học Python cơ bản | CLB 1 | `DRAFT` | +40 | 40 | 2 | DRAFT của CLB 1; officer demo thấy và công bố được |
| 7 | Gala Kết nối UIT | CLB 5 | `PUBLISHED` | +50 | 300 | 10 | |
| 8 | Hội thảo Khoa học sinh viên | Khoa 1 | `ENDED` | −19 | 150 | 6 | Đã có điểm |
| 9 | Seminar: Bảo mật ứng dụng web | CLB 3 | `PUBLISHED` | +8 | 60 | 7 | |
| 10 | Chia sẻ du học & thực tập | CLB 4 | `PUBLISHED` | +15 | 80 | 3 | |
| 11 | Workshop UI/UX cơ bản | CLB 5 | `PUBLISHED` | +18 | 50 | 4 | |
| 12 | Workshop Xây dựng mô hình AI | CLB 2 | `PUBLISHED` | +26 | 40 | 8 | |
| 13 | Workshop Kỹ năng thuyết trình | CLB 1 | `CANCELLED` | +7 | 100 | 5 | Để test badge "Đã huỷ" |
| 14 | Workshop: Kỹ năng đọc sách hiệu quả | CLB 6 | `DRAFT` | +30 | 70 | 5 | CLB chưa duyệt |

**Đăng ký cần có sẵn:**

| Sự kiện | Trạng thái | Số lượng |
|---|---|---|
| 1 | `REGISTERED` | 1 (id 1, qr_token hợp lệ) + 20 sinh viên khác |
| 2 | `REGISTERED` | 30 |
| 3 | `REGISTERED` = capacity, `WAITLISTED` = 5 | 30 + 5, **id 1 nằm ở vị trí chờ #1** |
| 4 | `REGISTERED` 40, trong đó **25 đã `checked_in_at`** | Dashboard realtime có số nhảy |
| 5 | `REGISTERED` = 1 (one fixture student) | Còn 1 chỗ, test race |
| 8 | `checked_in_at` cho id 1 | Đã sinh `training_point_logs` |

**`qr_token`:** a crypto-random unique value generated with `crypto.randomBytes`
for every seeded `REGISTERED` ticket. Do not derive it from the registration ID
or use a signed token. `WAITLISTED`/`CANCELLED` rows keep `qr_token = NULL`.

**`training_point_logs`:**

Historical points come only from checked-in registrations for events 4 and 8.
Event 4 produces 25 logs (one per checked-in attendee); event 8 produces one for
the demo student. The demo student is not among event 4's 25 attendees.

| Học kỳ | Điểm | Nguồn |
|---|---|---|
| `2026-1` | 6 | sự kiện 8 (đã check-in của id 1) |

> `semester` is derived from `events.start_time` at check-in, format `"YYYY-T"`.
> Both checked-in events fall in the same term, so the demo currently exposes one
> semester. Add a past event in an earlier term if a two-semester demo is needed.

---

## 6. Kịch bản demo chạy trên dữ liệu này

1. [CUT: out of scope for this delivery] **Admin** đăng nhập → `/admin/clubs` thấy CLB 6 `PENDING` → duyệt.
2. [CUT: depends on admin club approval] **Sinh viên** đăng nhập → `/clubs` thấy 6 CLB → vào CLB 6 vừa duyệt → xin gia nhập.
3. **Officer** (id 1) vào `/clubs/1/manage` → duyệt 3 đơn `PENDING`.
4. **Sinh viên** vào sự kiện 5 (đã có 1 người giữ chỗ) → đăng ký → vào **danh sách chờ** vị trí 1.
5. Đăng nhập `sv041@uit.edu.vn` (người đang giữ chỗ) → huỷ vé → sinh viên demo được **nâng lên**
   `REGISTERED` và nhận QR mới.
6. **Sinh viên** vào sự kiện 3 (đã đầy) → bấm "Tham gia danh sách chờ" → thấy vị trí chờ.
7. **Staff** mở `/check-in` → quét QR vé **sự kiện 4** (sự kiện của khoa 1) → màn hình xanh + điểm cộng.
   Staff nhận 403 với vé sự kiện 1 vì sự kiện đó thuộc CLB 1; officer `student@uit.edu.vn` quét vé sự kiện 1.
8. [CUT: Socket.IO dashboard/statistics] **Officer** mở `/events/4/manage` → dashboard
   `40 đăng ký / 25 check-in` cập nhật realtime khi staff quét thêm.
9. **Sinh viên** vào `/me/points` → thấy học kỳ `2026-1`, tổng điểm khớp.

---

## 7. Cách viết `seed.ts`

```ts
// prisma/seed.ts
const now = new Date()
const day = (n: number) => new Date(now.getTime() + n * 24 * 60 * 60 * 1000)

const passwordHash = await bcrypt.hash(process.env.SEED_DEMO_PASSWORD, 10)
```

The script refuses to run unless `SEED_DEMO_PASSWORD` is set and
`SEED_ALLOW_RESET` is exactly `yes`, and it prints the target host and database
before deleting anything.

- Xoá theo thứ tự FK trước khi tạo:
  `training_point_logs → event_announcements → event_managers → event_changes → event_tags → user_tags → followed_units → registrations → events → organizers → club_members → student_profiles → department_staff → tags → clubs → departments → users`.
- Tạo theo thứ tự ngược lại (bao gồm `tags` 8 dòng, `event_tags`, `user_tags`, `followed_units`).
- Dùng `createMany` cho 50 sinh viên và các `registrations` hàng loạt.
- In ra cuối script: số bảng đã tạo + 3 tài khoản demo, để người chạy biết đã xong.

**Kiểm tra sau khi seed:**

- 53 users (exactly one `STAFF`, one `ADMIN`), 6 clubs, 14 events.
- 7 organizers: 6 `CLUB` + 1 `DEPARTMENT`, no `USER`.
- `GET /api/v1/events?status=PUBLISHED` trả ≥ 8 sự kiện sắp tới.
- Sự kiện 3 có `isFull = true`, `waitlistCount = 5`.
- id 1 có 1 vé `REGISTERED` + 1 vé `WAITLISTED` cho các sự kiện sắp tới.
- `GET /api/v1/me/training-points` trả danh sách học kỳ có `2026-1`.
- Chạy seed lần hai cho cùng ID và cùng số dòng.

---

## 8. Schema alignment

The removed frontend mock and its fixture files are not part of this repository.
Use `backend/prisma/schema.prisma` as the structural source of truth and this
document only for demo values. The database is the source of truth once seeded.

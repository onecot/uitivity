# UITivity — Project Spec (bản hiện hành)

> **Trạng thái:** đang xây dựng schema database.
> **Cập nhật:** 2026-10-15
> **ERD gốc:** https://drive.google.com/file/d/1fq4m4XkzUZtN8gMSINtp7Xgk2y9Ylc5q/view?usp=sharing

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
| Frontend | React + Vite |
| Real-time | Socket.IO |
| Test | Jest + Supertest |
| Docs | Swagger tại `/api/docs` |
| Repo | Monorepo, npm workspaces (`apps/api`, `apps/web`) |
| Deploy | Docker cho API, FE trên Vercel/Netlify, DB managed |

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

Một người có thể là `STUDENT` ở `users.role` nhưng vẫn đứng tổ chức sự kiện của một CLB.
Khi gán quyền phải kiểm tra `role`, không dùng `club_members.status` để suy ra quyền hệ thống.

> **Chưa quyết định:** CLB có phân cấp chức vụ (officer/owner) không? Nếu có thì thêm `position` vào
> `club_members`. Xem OQ-05.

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
| PK/FK | `user_id` | Int | → `users.id`, quan hệ 1-1 |
| | `student_id` | VarChar | **unique** (bắt buộc — xem OQ-01) |

**`clubs`**: `id`, `name`, `created_at`

**`departments`**: `id`, `name`, `created_at`

**`department_staff`**: `user_id` → `users.id`, `department_id` → `departments.id`,
khóa chính composite `(user_id, department_id)`

**`organizers`**
| PK | Cột | Kiểu | Ghi chú |
|---|---|---|---|
| PK | `id` | Int | |
| | `type` | Enum(`USER`,`CLUB`,`DEPARTMENT`) | |
| FK | `user_id` | Int, nullable | → `users.id` |
| FK | `club_id` | Int, nullable | → `clubs.id` |
| FK | `department_id` | Int, nullable | → `departments.id` |
| | `created_at` | DateTime | |

**`club_members`**
| PK | Cột | Kiểu | Ghi chú |
|---|---|---|---|
| PK | `id` | Int | |
| FK | `user_id` | Int | → `users.id` |
| FK | `club_id` | Int | → `clubs.id` |
| | `status` | Enum(`PENDING`,`ACTIVE`,`LEFT`) | default **`PENDING`** |
| | `joined_at` | DateTime, nullable | set khi officer duyệt |
| | `left_at` | DateTime, nullable | set khi rời CLB |

Ràng buộc: **unique `(user_id, club_id)`** — chặn join 1 CLB 2 lần.
Xóa CLB → xóa luôn `club_members` (`ON DELETE CASCADE`).

**`events`**
| PK | Cột | Kiểu | Ghi chú |
|---|---|---|---|
| PK | `id` | Int | |
| | `name` | VarChar(191) | |
| FK | `organizer_id` | Int | → `organizers.id` |
| | `status` | Enum(`draft`,`published`,`ongoing`,`ended`,`cancelled`) | |
| | `speaker` | VarChar, nullable | người diễn giả (xem OQ-04) |
| | `start_time` | DateTime | **index** — truy vấn sự kiện theo khoảng thời gian |
| | `end_time` | DateTime | |
| | `location` | VarChar | |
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
| | `status` | Enum(`registered`,`waitlisted`,`cancelled`,`attended`) | xem OQ-02 |
| | `qr_token` | VarChar, **unique** | vé QR ký, dùng 1 lần |
| | `checked_in_at` | DateTime, nullable | |
| | `created_at` | DateTime | |

Ràng buộc: **unique `(user_id, event_id)`** — chặn đăng ký trùng.
Index `(event_id, status)` — đếm số đăng ký / check-in cho dashboard BTC.

**`training_point_logs`**
| PK | Cột | Kiểu | Ghi chú |
|---|---|---|---|
| PK | `id` | Int | |
| FK | `student_id` | VarChar | → `student_profiles.student_id` |
| FK | `event_id` | Int | → `events.id` |
| | `points` | Int | |
| | `created_at` | DateTime | |
| | `semester` | VarChar | format xem OQ-03 |

> **Luật cộng điểm:** `events.training_points` là giá trị *cấu hình*. Khi check-in thành công,
> copy giá trị đó vào `training_point_logs.points`. Tách 2 bảng là cố ý để khi admin đổi điểm của
> sự kiện sau này, lịch sử điểm đã cấp không bị thay đổi theo. **Không coi 2 cột này là dữ liệu trùng.**

---

## 5. Index đã chốt

| Bảng | Index | Lý do |
|---|---|---|
| `users` | unique `email` | đăng nhập bằng email |
| `student_profiles` | unique `student_id` | tra cứu theo mã SV (xem OQ-01) |
| `club_members` | unique `(user_id, club_id)` | chặn join trùng |
| `registrations` | unique `(user_id, event_id)` | chặn đăng ký trùng |
| `registrations` | unique `qr_token` | vé QR không trùng nhau |
| `registrations` | `(event_id, status)` | dashboard BTC đếm đăng ký/check-in |
| `events` | `(start_time)` | sắp xếp/lọc sự kiện theo thời gian |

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
| QR bị sao chép | token ký, gắn `event_id`, dùng 1 lần |
| Demo trống | seed script: 5-6 CLB, 15+ sự kiện, 50+ user giả |
| Scope phình | ăn P1 xong mới đụng P2 |

---

## 8. Open questions

Các câu hỏi dưới đây **chưa có quyết định**. Cần chốt trước khi viết `schema.prisma` cho các
bảng liên quan.

### OQ-01. `student_profiles.student_id` có cần unique không? — **chặn**
`training_point_logs.student_id` trỏ tới cột này. MySQL bắt buộc cột được tham chiếu phải có
index unique, Prisma cũng từ chối quan hệ trỏ tới cột không unique. → **Phải `@unique`.**
Cần xác nhận mã SV có thật sự là duy nhất toàn trường không.

### OQ-02. `registrations.status` có giữ giá trị `attended` không? — **chặn**
Có `attended` *và* `checked_in_at` nghĩa là 2 nơi cùng nói "đã điểm danh". Lệch nhau thì báo cáo điểm
sai. Chọn 1:
- (a) bỏ `attended` khỏi enum, suy ra từ `checked_in_at != null` — *tao nghiêng về cách này*
- (b) giữ `attended`, bỏ `checked_in_at`

### OQ-03. Format của `semester`?
Đề xuất `"2024-1"` / `"2024-2"`. Cần chốt để lọc báo cáo theo học kỳ không bị lệch.
Có cần lưu `year` và `term` tách riêng không?

### OQ-04. `events.speaker` là gì?
Tên người diễn giả nhập tay (string), hay trỏ tới một `user`? Nếu trỏ `users` thì người ngoài UIT
(khách mời) không có tài khoản → không lưu được. Đề xuất: string.

### OQ-05. CLB có phân cấp chức vụ (officer/owner) không?
`club_members` hiện chỉ có `status`, chưa có `position`. Nếu cần phân quyền "officer của CLB này
được duyệt đơn" thì thêm cột `position`. Chốt sớm vì ảnh hưởng logic duyệt đơn.

### OQ-06. `organizers` — ràng buộc chưa được bảo vệ ở tầng DB
Cấu trúc `type` enum + 3 FK nullable cho phép dữ liệu sai: `type='CLUB'` nhưng `club_id` NULL,
hoặc cả 3 FK đều NULL, hoặc cả 3 đều có giá trị. MySQL không có CHECK constraint được Prisma hỗ trợ
một cách tự nhiên. Cân nhắc:
- (a) giữ nguyên, validate ở tầng code — dễ sót
- (b) bỏ bảng `organizers`, cho `events` mang luôn 3 FK nullable — đơn giản hơn

### OQ-07. Sinh viên thuộc khoa nào?
`student_profiles` không có `department_id`. `department_staff` chỉ gắn giảng viên/nhân viên vào
khoa. Nếu cần tính năng "sự kiện của khoa em" hoặc lọc theo khoa thì phải thêm `department_id`
vào `student_profiles`.

### OQ-08. Quy ước viết enum — hoa hay thường
Hiện không nhất quán: `role`, `MemberStatus`, `type` viết HOA; `events.status`,
`registrations.status` viết thường. MySQL lưu đúng chuỗi khai báo nên chạy được, nhưng dễ nhầm khi
đọc log. Chọn 1 quy ước cho toàn bộ project.

### OQ-09. Check-in: có cần lưu ai quét không?
Nếu cần truy vết "officer nào đã quét vé này" thì phải thêm `checked_in_by` (→ `users.id`) hoặc
tách bảng `check_ins`. Chưa có trong ERD hiện tại.

### OQ-10. Có chống trùng lịch không?
Spec cũ có nhắc cảnh báo khi đăng ký 2 sự kiện trùng giờ. Có giữ tính năng này không? Nếu có thì
logic ở tầng API, không cần đổi schema.

---

## 9. Trạng thái công việc

- [x] Chốt tech stack, khởi tạo monorepo
- [x] Dựng Prisma 7 + MySQL, config chạy được (`prisma.config.ts`, driver adapter)
- [x] Viết `users`, `clubs`, `club_members` + migration
- [ ] Sửa migration default `club_members.status` (đang còn `ACTIVE` thay vì `PENDING`)
- [ ] Viết `departments`, `organizers` (cần OQ-06)
- [ ] Viết `student_profiles`, `department_staff` (cần OQ-01, OQ-07)
- [ ] Viết `events` (cần OQ-04, OQ-08)
- [ ] Viết `registrations` (cần OQ-02, OQ-09)
- [ ] Viết `training_point_logs` (cần OQ-03)
- [ ] Seed script
- [ ] Express server + auth
- [ ] Swagger
- [ ] React frontend
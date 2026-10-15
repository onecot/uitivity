## 1. Role

|Role|Quyền|
|---|---|
|Student|Xem CLB/sự kiện, xin gia nhập, đăng ký sự kiện, xem vé QR, xem điểm rèn luyện|
|Club Officer|Quản lý thành viên CLB, tạo sự kiện, quét QR check-in|
|Club Owner|Như Officer + gán chức vụ, sửa hồ sơ CLB|
|Admin|Duyệt CLB mới, duyệt sự kiện (nếu cần), cấu hình điểm rèn luyện, xem thống kê toàn trường|

## 2. Tính năng theo độ ưu tiên

**P0: lõi (xong trước cuối tuần 4)**

- Auth: đăng ký (email + MSSV), đăng nhập JWT + refresh token, phân quyền theo role.
- CLB: danh sách, tìm kiếm, hồ sơ, đơn xin gia nhập → duyệt/từ chối.
- Sự kiện: CRUD, trạng thái (draft → published → ongoing → ended → cancelled), giới hạn slot.
- Đăng ký sự kiện → sinh vé có mã QR (token ký, dùng 1 lần).
- Check-in: officer quét QR bằng camera điện thoại (web), ghi thời gian.
- Điểm rèn luyện: check-in xong tự cộng điểm theo cấu hình của sự kiện.

**P1: ăn bonus (tuần 5-6, làm hết được thì tốt)**

- Waitlist tự động: hết slot thì vào hàng chờ, có người hủy thì người đầu hàng chờ được lên và nhận thông báo.
- Chống trùng lịch: đăng ký sự kiện đụng giờ sự kiện đã đăng ký thì cảnh báo/chặn.
- Dashboard real-time cho BTC: số đăng ký, số check-in cập nhật liền (Socket.IO).
- Xuất báo cáo điểm rèn luyện theo học kỳ (PDF/Excel).

**P2: nếu dư thời gian**

- Gợi ý sự kiện theo tag quan tâm + lịch sử tham gia.
- Thống kê CLB (tỷ lệ tham gia, tăng trưởng thành viên, biểu đồ).
- Lịch tổng cho admin, phát hiện CLB tổ chức đụng nhau.
- Thông báo email (waitlist, nhắc sự kiện).

**Ngoài scope, không làm:** SSO trường, thanh toán, chat, app mobile native.

## 3. Database (MySQL, khuyên dùng vì quan hệ rõ)

- `users` (id, email, password_hash, student_id, full_name, faculty, role, created_at)
- `clubs` (id, name, slug, description, category_id, logo_url, status, created_by)
- `club_categories` (id, name)
- `club_members` (id, club_id, user_id, position: member/officer/owner, status: pending/active/left, joined_at)
- `events` (id, club_id, title, description, location, start_time, end_time, capacity, status, training_points, registration_deadline, created_by)
- `event_tags` / `tags` (nhiều-nhiều, dùng cho gợi ý và tìm kiếm)
- `registrations` (id, event_id, user_id, status: registered/waitlisted/cancelled/attended, waitlist_position, qr_token, registered_at, checked_in_at)
- `training_points` (id, user_id, event_id, points, semester, awarded_at)
- `notifications` (id, user_id, type, payload, read_at)

Index cần: `registrations(event_id, status)`, `events(start_time)`, unique `(event_id, user_id)`, unique `(club_id, user_id)`.

## 4. API chính (REST, prefix `/api/v1`)

- `POST /auth/register`, `/auth/login`, `/auth/refresh`, `GET /auth/me`
- `GET/POST /clubs`, `GET/PATCH /clubs/:id`
- `POST /clubs/:id/join`, `GET /clubs/:id/members`, `PATCH /clubs/:id/members/:uid` (duyệt, gán chức vụ)
- `GET/POST /events`, `GET/PATCH/DELETE /events/:id`
- `POST /events/:id/register`, `DELETE /events/:id/register` (hủy → kích hoạt waitlist)
- `GET /me/registrations`, `GET /me/tickets/:id` (QR)
- `POST /events/:id/checkin` (body: qr_token, chỉ officer)
- `GET /events/:id/stats` (+ socket channel real-time)
- `GET /me/training-points?semester=`, `GET /admin/reports/training-points`
- Admin: `PATCH /admin/clubs/:id/approve`, `GET /admin/stats`

Chuẩn: phân trang, lọc/sắp xếp, mã lỗi thống nhất, validation (Joi/Zod), rate limit cho login và check-in.

## 5. Tech stack

- **Backend:** Node.js + Express, Prisma hoặc Sequelize, MySQL, JWT, Socket.IO, Zod.
- **Frontend:** React + Vite, React Router, TanStack Query, Tailwind, thư viện quét QR (html5-qrcode), Recharts.
- **Hạ tầng:** Docker, deploy API (Render/Railway/VPS), DB managed (Railway/PlanetScale-like/Aiven), FE trên Vercel/Netlify. Swagger UI tại `/api/docs`.
- **Chất lượng:** Jest + Supertest cho luồng chính, GitHub Actions chạy test, ESLint.

## 6. Luồng chính phải mượt (demo)

Tạo CLB → duyệt → tạo sự kiện → sinh viên đăng ký (đầy → waitlist) → có người hủy → waitlist lên → quét QR check-in → dashboard nhảy số → điểm rèn luyện cộng → xuất báo cáo.

## 7. Timeline 7 tuần

|Tuần|Việc|
|---|---|
|1|Chốt schema, dựng repo (2 repo hoặc monorepo), auth, CI, deploy khung sớm|
|2|CLB + thành viên (API + UI)|
|3|Sự kiện + đăng ký + vé QR|
|4|Check-in + điểm rèn luyện. **Mốc: luồng chính chạy end-to-end trên live URL**|
|5|Waitlist + chống trùng lịch + real-time|
|6|Báo cáo, admin, thống kê, viết test, Swagger hoàn chỉnh|
|7|Polish UI, seed dữ liệu demo, PPT + Word, tập demo, đệm rủi ro|

## 8. Chia việc cho 2 người

Mỗi người làm trọn một tính năng từ DB → API → UI.
- **Người A:** auth, CLB, thành viên, admin, thống kê.
- **Người B:** sự kiện, đăng ký, waitlist, QR check-in, điểm rèn luyện, real-time.

## 9. Rủi ro và cách chặn

- **Quét QR trên điện thoại cần HTTPS:** deploy HTTPS ngay từ tuần 1, đừng để cuối.
- **Race condition khi đăng ký:** dùng transaction + khóa hàng khi kiểm tra slot, nếu không thì vượt capacity. Viết test cho việc này, giảng viên rất thích.
- **QR bị sao chép:** token ký, dùng 1 lần, gắn event_id.
- **Demo trống:** viết seed script tạo 5-6 CLB, 15+ sự kiện, 50+ user giả.
- **Scope phình:** P1 chưa xong thì không đụng P2.
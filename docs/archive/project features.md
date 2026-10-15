## 1. Stack (chốt, không đổi)

- **DB:** MySQL. **API:** Node + Express + Prisma + Zod + JWT. **FE:** React + Vite + TanStack Query + Tailwind.
- **Real-time:** Socket.IO. **Test:** Jest + Supertest. **Docs:** Swagger tại `/api/docs`.
- **Deploy:** Docker cho API, FE trên Vercel/Netlify, DB managed. HTTPS từ tuần 1.
- **Repo:** 1 repo
	- **Workspace:** dùng npm workspaces (đơn giản, không cần Turborepo/Nx, đừng thêm công cụ thừa).
	- **Deploy:** vẫn tách được. Vercel/Netlify trỏ vào `apps/web`, Render/Railway trỏ vào `apps/api` (đặt root directory cho từng service).
	- **CI:** một workflow, hai job (lint + test api, build web). Dùng `paths` filter để job nào chỉ chạy khi thư mục đó đổi.
	- **Commit:** prefix theo phạm vi, ví dụ `feat(api): ...`, `fix(web): ...`.
	- **Nhánh:** `main` khóa, mỗi tính năng một nhánh `feat/<tên>`, merge qua PR, người kia review. Vertical slice nên một PR thường đụng cả `api` và `web`, tốt cho việc review hiểu toàn luồng.
```
clubhub/
├── apps/
│   ├── api/          # Express + Prisma
│   └── web/          # React + Vite
├── docs/             # ERD, ADR, sequence diagram
├── docker-compose.yml  # MySQL + API chạy local
├── .github/workflows/ci.yml
├── package.json      # npm workspaces
└── README.md
```
	
## 2. Tính năng (chốt)

**MUST: không xong thì coi như trượt**

1. Auth: đăng ký (email + MSSV), login, JWT + refresh token, role Student/Officer/Owner/Admin.
2. CLB: danh sách, tìm kiếm, hồ sơ, admin duyệt CLB mới.
3. Thành viên: xin gia nhập, officer duyệt/từ chối, gán chức vụ.
4. Sự kiện: CRUD, trạng thái, capacity, điểm rèn luyện của sự kiện.
5. Đăng ký sự kiện + vé QR (token ký, 1 lần dùng), hủy đăng ký.
6. Check-in bằng quét QR + điểm rèn luyện cộng tự động, sinh viên xem điểm theo học kỳ.

**SHOULD: đây là phần ăn bonus**  
7. Waitlist tự động (transaction + khóa hàng, có test chống vượt slot).  
8. Chống trùng lịch khi đăng ký.  
9. Dashboard real-time cho BTC (đã đăng ký / đã check-in) qua Socket.IO.

**COULD: chỉ làm nếu tuần 7 còn dư**  
10. Xuất báo cáo điểm rèn luyện ra Excel.

**CẮT HẲN:** gợi ý sự kiện, thống kê CLB nâng cao, email, lịch tổng admin, SSO, thanh toán, chat. Lý do: thầy hỏi sâu, ít tính năng mà hiểu tường tận thắng nhiều mà mù mờ.

## 3. Chia việc (vertical slice)

- **A:** auth, CLB, thành viên, admin (#1-3) + trang UI tương ứng.
- **B:** sự kiện, đăng ký, QR check-in, điểm, waitlist, chống trùng, real-time (#4-9) + trang UI tương ứng.
- Schema, API contract, quyết định kiến trúc: **cả hai cùng làm ở tuần 1.**

## 4. Định nghĩa "xong" cho mỗi tính năng

DB migration ✓ → API + validation ✓ → Swagger ✓ → UI ✓ → 1-2 test ✓ → người kia review và giải thích lại được ✓.

## 5. Kế hoạch 7 tuần

|Tuần|Mục tiêu|Mốc kiểm tra|
|---|---|---|
|1|ERD chung, Swagger khung, repo + CI, auth, **deploy khung lên live URL**|Đăng nhập được trên bản live|
|2|CLB + thành viên (A), sự kiện CRUD (B)|Tạo CLB, tạo sự kiện qua UI|
|3|Đăng ký + vé QR (B), admin duyệt + role guard (A)|Đăng ký ra QR|
|4|Check-in + điểm rèn luyện (B), hoàn thiện UI phần A|**Luồng chính chạy end-to-end trên live**|
|5|Waitlist + chống trùng (B), test + seed data (A)|Test race condition pass|
|6|Real-time dashboard (B), trang điểm/báo cáo, polish UI (A)|Đủ MUST + SHOULD|
|7|Sửa lỗi, PPT + Word, tập vấn đáp chéo, đệm rủi ro|Demo trơn 2 lần liên tiếp|

**Luật cứng:** hết tuần 4 chưa có luồng chính trên live thì cắt SHOULD #8 và #9 ngay, không kéo dài.

## 6. Checklist nộp bài

GitHub 2 repo + README có hướng dẫn chạy, Swagger public, API base URL public, live URL, PPT, Word ngắn, seed script (5-6 CLB, 15+ sự kiện, 50+ user giả).

## 7. Việc phải chốt trong tuần 1

Tên sản phẩm, quy chế điểm rèn luyện dùng trong demo (mỗi sự kiện cộng bao nhiêu, trần mỗi học kỳ), quy ước nhánh/commit, ai làm việc gì ở tuần 1.
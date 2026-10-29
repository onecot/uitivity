# UI Checklist — đầu vào cho wireframe

> **Mục đích:** chốt trước khi vẽ/dựng UI để không phải vẽ lại. Bám theo
> `docs/api-contract.md` (endpoint + `viewer` quyền) và `docs/uitivity-spec.md` §3, §8.
> **Ai dùng:** người làm wireframe/UI, người code FE, người review.

---

## 1. Permission matrix

`Guest` = chưa đăng nhập. `Officer/Owner` = `club_members.position`, **không** phải `users.role`.

| Route | Guest | STUDENT | STAFF | ADMIN | Officer/Owner của CLB đó |
|---|---|---|---|---|---|
| `/` | xem | xem | xem | xem | xem |
| `/clubs`, `/clubs/:id` | xem | xem + xin gia nhập | xem | xem | xem + quản lý |
| `/clubs/:id/manage` | — | — | — | xem | **toàn quyền** |
| `/events`, `/events/:id` | xem | xem + đăng ký | xem | xem | xem + đăng ký |
| `/events/:id/manage` | — | — | — | xem | **toàn quyền** (nếu là organizer) |
| `/my-tickets` | → login | ✓ | ✓ | ✓ | ✓ |
| `/my-clubs` | → login | ✓ | ✓ | ✓ | ✓ |
| `/me/points` | → login | ✓ | ✓ | ✓ | ✓ |
| `/check-in` | — | — | ✓ | ✓ | ✓ (sự kiện của CLB mình) |
| `/admin/clubs` | — | — | — | ✓ | — |
| `/admin/departments` | — | — | — | ✓ | — |

**Action-level:**

| Hành động | Điều kiện hiện nút |
|---|---|
| Xin gia nhập CLB | đã login và `viewer.myMembership === null` |
| Duyệt / từ chối đơn | `viewer.canManage` (CLB) |
| Gán chức vụ | `position === 'OWNER'` + `viewer.canManage` |
| Tạo / sửa sự kiện | `viewer.canManage` (sự kiện) |
| Publish / hủy sự kiện | organizer hoặc ADMIN |
| Đăng ký | `viewer.canRegister === true` |
| Hủy đăng ký | có `viewer.myRegistration` với `status !== 'CANCELLED'` |
| Quét QR | STAFF, ADMIN, hoặc organizer của sự kiện |

> FE **không** tự so `role` để hiện nút. Luôn đọc `viewer.*` từ response.

---

## 2. State inventory — mỗi trang phải có 4 trạng thái

Thiếu trạng thái rỗng/lỗi là lý do phổ biến nhất khiến demo trông "chưa xong".

| Trang | Loading | Rỗng | Lỗi | Đặc biệt |
|---|---|---|---|---|
| `/clubs` | skeleton 6 card | "Không tìm thấy CLB" + nút xoá từ khoá | banner retry | từ khoá dài, tên CLB dài |
| `/clubs/:id` | skeleton | — | 404 CLB | chưa tham gia / `PENDING` / `ACTIVE` / có nút quản lý |
| `/events` | skeleton 4 card | "Chưa có sự kiện" theo filter | banner retry | filter không có kết quả |
| `/events/:id` | skeleton | — | 404 | còn chỗ / **đầy → waitlist** / đã đăng ký / đã huỷ / đã kết thúc / quá hạn |
| `/my-tickets` | skeleton | "Chưa đăng ký sự kiện" | banner retry | vé thường (QR) / vé waitlist (không QR, hiện vị trí) / đã điểm danh |
| `/check-in` | camera đang mở | chưa quét | camera bị từ chối | quét đúng / vé sai / vé đã dùng / sai sự kiện / mất mạng |
| `/clubs/:id/manage` | skeleton | "Không có đơn chờ" | 403 | tab: chờ duyệt / thành viên / đã rời |
| `/events/:id/manage` | skeleton | "Chưa có người đăng ký" | 403 | dashboard realtime / danh sách điểm danh |
| `/admin/clubs` | skeleton | "Không có CLB chờ duyệt" | 403 | tab: chờ duyệt / đã duyệt / từ chối |
| `/admin/departments` | skeleton | "Chưa có khoa" | 403 | bảng + form thêm |
| `/me/points` | skeleton | "Chưa có điểm trong học kỳ này" | banner | dropdown học kỳ, tổng điểm |

**Bắt buộc cho mọi trang:** trạng thái 401 → hiện "phiên hết hạn" thay vì màn hình trắng.

---

## 3. Edge case cần vẽ

| Case | UI |
|---|---|
| Đăng ký trùng giờ (`SCHEDULE_CONFLICT`) | Dialog/box vàng liệt kê sự kiện trùng + nút "Vẫn đăng ký" |
| Sự kiện đầy khi bấm đăng ký | Chuyển thành "Tham gia danh sách chờ", hiện vị trí chờ #n |
| Được đẩy lên từ waitlist | Toast "Bạn đã có vé cho …" + vé xuất hiện ở `/my-tickets` |
| Vé QR đã dùng | Màn check-in: banner đỏ + giờ đã quét |
| Vé sai / QR hỏng | Banner đỏ "Mã QR không hợp lệ" + rung máy |
| Đăng ký xong nhưng sự kiện bị huỷ | Vé hiện badge "Đã huỷ", không có QR |
| Hết hạn đăng ký | Nút disabled "Đã đóng đăng ký" |
| CLB `PENDING` | Không xuất hiện ở `/clubs`; chỉ admin thấy ở `/admin/clubs` |
| Tên dài | Card 2 dòng + `line-clamp`, không vỡ layout |
| Múi giờ | Mọi giờ hiển thị theo giờ VN, có nhãn ngày rõ ràng |
| Mạng chậm / mất mạng | Skeleton + banner "Không kết nối được, thử lại" |

---

## 4. Component inventory

| Component | Props chính | Ghi chú |
|---|---|---|
| `Button` | `variant: primary/secondary/ghost/danger`, `disabled`, `loading` | Có trạng thái loading, không đổi width |
| `Input` | `label`, `error`, `hint` | Lỗi hiện dưới field, viền đỏ |
| `Select` | `label`, `options`, `error` | Dùng cho lọc học kỳ, trạng thái |
| `Card` | `className`, children | Nền trắng, viền nhạt |
| `Badge` | `tone: neutral/success/warning/danger/info` | Map từ enum qua `types/labels.ts` |
| `Modal` | `open`, `onClose`, `title`, footer | Focus trap, Esc để đóng |
| `Toast` | `tone`, `message`, tự tắt 4s | Dùng cho hành động thành công |
| `Table` | `columns`, `rows`, `empty` | Cuộn ngang trên mobile |
| `Skeleton` | `lines`, `className` | Dùng khi loading |
| `EmptyState` | `title`, `description`, `action` | |
| `Tabs` | `items`, `value`, `onChange` | Dùng ở trang manage |
| `StatCard` | `label`, `value`, `hint` | Dashboard BTC |
| `QRCode` | `value`, `size` | `qrcode.react` |
| `QRScanner` | `onDecode`, `onError`, `paused` | `html5-qrcode`, khoá 2s chống quét trùng |

**Đã có trong code (dựng trước, chờ style):** `Button`, `Input`, `Card`, `Badge`, `Spinner`,
`EmptyState`, `PlaceholderPage`. Còn lại chưa làm.

---

## 5. Yêu cầu handoff từ design

- Mobile-first: vẽ ở **375px** trước, rồi 768px và 1280px.
- Touch target ≥ 44px (nút quét QR, duyệt đơn).
- Không dùng màu làm tín hiệu duy nhất — badge luôn kèm chữ.
- Mọi trạng thái ở §2 phải có khung; thiếu thì FE dùng tạm `EmptyState`.
- Ảnh: cover sự kiện tỉ lệ 16:9, logo CLB vuông 1:1.
- Không cần dark mode (cắt scope).

---

## 6. Thứ tự dựng đề xuất

1. Login + layout + `Button/Input/Card/Badge` (đã có khung).
2. `/clubs`, `/clubs/:id`, `/events`, `/events/:id` (đã có khung, chờ style).
3. `/my-tickets` (đã có khung) → `/me/points`.
4. `/clubs/:id/manage`, `/events/:id/manage` (dashboard realtime).
5. `/check-in` (sau khi QR spike chạy được trên điện thoại).
6. `/admin/clubs`, `/admin/departments`.

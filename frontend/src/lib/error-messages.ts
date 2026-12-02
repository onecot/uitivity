import { ApiError } from "./api.ts";

const FALLBACK_MESSAGE = "Đã có lỗi xảy ra. Vui lòng thử lại.";

/**
 * Backend error code -> one Vietnamese sentence the user can act on.
 * This is the only place that maps codes to copy, so screens stay consistent.
 */
const MESSAGES: Record<string, string> = {
  NETWORK_ERROR: "Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.",
  VALIDATION_ERROR: "Thông tin chưa hợp lệ. Vui lòng kiểm tra lại các ô đã nhập.",
  UNAUTHENTICATED: "Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.",
  TOKEN_EXPIRED: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
  INVALID_CREDENTIALS: "Email hoặc mật khẩu không đúng.",
  EMAIL_TAKEN: "Email này đã được sử dụng. Hãy đăng nhập hoặc dùng email khác.",
  STUDENT_ID_TAKEN: "MSSV này đã được sử dụng. Kiểm tra lại hoặc liên hệ phòng đào tạo.",
  FORBIDDEN: "Bạn không có quyền thực hiện thao tác này.",
  NOT_FOUND: "Không tìm thấy nội dung này.",
  INTERNAL_ERROR: "Hệ thống đang gặp sự cố. Vui lòng thử lại sau ít phút.",
  EMPTY_RESPONSE: "Máy chủ trả về dữ liệu không hợp lệ. Vui lòng thử lại.",
  ALREADY_REGISTERED: "Bạn đã đăng ký sự kiện này rồi.",
  REGISTRATION_CLOSED: "Sự kiện đã đóng đăng ký.",
  EVENT_CANCELLED: "Sự kiện đã bị huỷ.",
  TICKET_ALREADY_CHECKED_IN: "Vé này đã được điểm danh.",
  ALREADY_CHECKED_IN: "Vé này đã được điểm danh.",
  REGISTRATION_CANCELLED: "Vé này đã bị huỷ nên không thể điểm danh.",
  REGISTRATION_WAITLISTED: "Vé đang trong danh sách chờ nên chưa thể điểm danh.",
  INVALID_QR_TOKEN: "Mã QR không hợp lệ hoặc không thuộc sự kiện này.",
  STUDENT_PROFILE_MISSING: "Tài khoản này chưa có hồ sơ sinh viên.",
  STUDENT_ONLY: "Chỉ tài khoản sinh viên mới có thể gán vào câu lạc bộ.",
  ALREADY_MEMBER: "Bạn đã gửi đơn hoặc đang là thành viên của CLB này.",
  CLUB_NOT_APPROVED: "CLB này chưa được duyệt nên chưa nhận thành viên.",
  NOT_ACTIVE_MEMBER: "Bạn không còn là thành viên đang hoạt động của CLB này.",
  NOT_PENDING: "Đơn này đã được xử lý rồi.",
  EVENT_STATE_CONFLICT: "Sự kiện đang ở trạng thái không cho phép thao tác này.",
  EVENT_SCHEDULE_INVALID:
    "Thời gian mới chưa hợp lệ: giờ kết thúc phải sau giờ bắt đầu và không sớm hơn hạn đăng ký.",
  EVENT_CAPACITY_BELOW_REGISTERED:
    "Sức chứa không thể nhỏ hơn số sinh viên đã đăng ký hiện tại.",
  EVENT_HAS_NON_MEMBER_REGISTRATIONS:
    "Không thể chuyển sự kiện đã công bố sang Nội bộ CLB khi đang có sinh viên ngoài CLB giữ vé hoặc trong danh sách chờ.",
  TAG_TAKEN: "Mã chủ đề này đã tồn tại. Chọn mã khác.",
  TAG_IN_USE: "Chủ đề còn sự kiện hoặc người theo dõi nên chưa xoá được.",
  ALREADY_ASSIGNED: "Tài khoản này đã được gán cho đơn vị này rồi.",
  ALREADY_MANAGER: "Tài khoản này đã là đồng quản lý của sự kiện.",
  ORGANIZER_INVALID: "Thông tin đơn vị tổ chức không hợp lệ.",
  ORGANIZER_NOT_CONFIGURED: "Đơn vị này chưa được cấu hình quyền tạo sự kiện.",
  USER_NOT_FOUND: "Không tìm thấy tài khoản với email này.",
  UNKNOWN_ERROR: "Đã có lỗi không xác định. Vui lòng thử lại.",
  UPLOAD_INVALID_TYPE: "Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP.",
  UPLOAD_EMPTY: "Tệp ảnh trống. Vui lòng chọn ảnh khác.",
  UPLOAD_TOO_LARGE: "Ảnh vượt quá dung lượng tối đa 4 MB.",
  UPLOAD_NOT_CONFIGURED: "Chức năng tải ảnh chưa được cấu hình trên máy chủ.",
};

export function messageForError(error: unknown): string {
  if (error instanceof ApiError) {
    return MESSAGES[error.code] ?? FALLBACK_MESSAGE;
  }
  return FALLBACK_MESSAGE;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const STUDENT_ID_PATTERN = /^\d{8}$/;
const PHONE_PATTERN = /^\d{10}$/;

/** Client-side mirrors of the backend rules; Vietnamese copy for the user. */
export function validateName(value: string): string | undefined {
  if (!value.trim()) {
    return "Nhập họ và tên.";
  }
  if (value.trim().length > 191) {
    return "Họ tên quá dài.";
  }
  return undefined;
}

export function validateEmail(value: string): string | undefined {
  if (!value.trim()) {
    return "Nhập email.";
  }
  if (!EMAIL_PATTERN.test(value.trim())) {
    return "Email chưa đúng định dạng.";
  }
  return undefined;
}

export function validatePassword(value: string): string | undefined {
  if (!value) {
    return "Nhập mật khẩu.";
  }
  if (value.length < 8) {
    return "Mật khẩu phải có ít nhất 8 ký tự.";
  }
  return undefined;
}

export function validateStudentId(value: string): string | undefined {
  if (!value.trim()) {
    return "Nhập MSSV.";
  }
  if (!STUDENT_ID_PATTERN.test(value.trim())) {
    return "MSSV gồm đúng 8 chữ số.";
  }
  return undefined;
}

export function validatePhone(value: string): string | undefined {
  if (!value.trim()) {
    return undefined;
  }
  if (!PHONE_PATTERN.test(value.trim())) {
    return "Số điện thoại gồm 10 chữ số.";
  }
  return undefined;
}

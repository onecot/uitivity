/**
 * UIT-specific product copy. Everything the school may want to rename lives
 * here so the rest of the UI stays generic.
 */
export const school = {
  name: "Trường Đại học Công nghệ Thông tin",
  shortName: "UIT",
  appName: "UITivity",
  tagline: "Mọi hoạt động UIT, một nơi.",
  labels: {
    studentId: "MSSV",
    department: "Khoa",
    className: "Lớp",
    trainingPoints: "Điểm rèn luyện",
    // Organizer value for a listed event published by an outside organisation.
    externalPartnerUnit: "Đối tác bên ngoài",
  },
  emailDomain: "uit.edu.vn",
  emailPlaceholder: "ban@uit.edu.vn",
  course: "CSBU109",
  // Shown on every LISTED event (curated public announcement).
  // MANAGED events are demo data; they are never real UIT events.
  sampleEventLabel: "Sự kiện minh họa",
  sampleEventNote:
    "Đây là dữ liệu minh họa để trình diễn đăng ký, vé QR và điểm danh, không phải sự kiện thật của nhà trường.",
  listedDisclaimer:
    "Thông tin tham khảo từ thông báo công khai; vui lòng xác nhận tại nguồn. UITivity là đồ án môn học, không phải kênh thông tin chính thức của nhà trường.",
  footer: "UITivity · Trường Đại học Công nghệ Thông tin",
} as const;

/** `2026-1` → `Học kỳ 1 năm học 2026–2027`. */
export function semesterLabel(semester: string): string {
  const [yearText, term] = semester.split("-");
  const year = Number(yearText);

  if (!Number.isInteger(year) || (term !== "1" && term !== "2")) {
    return semester;
  }

  return `Học kỳ ${term} năm học ${year}–${year + 1}`;
}

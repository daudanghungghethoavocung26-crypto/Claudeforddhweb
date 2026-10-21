import type { Language } from "../domain/model.ts";

/**
 * Gợi ý phân loại nội dung. Đây chỉ là danh sách gợi ý trong biểu mẫu/tệp mẫu:
 * người soạn vẫn được nhập tự do (ví dụ "HSK 3.0 cấp 4", "TOEIC 750").
 */
export const CERTIFICATES: Record<Language, string[]> = {
  en: ["CEFR", "IELTS", "TOEIC", "TOEFL iBT"],
  ko: ["TOPIK I", "TOPIK II"],
  ja: ["JLPT", "NAT-TEST"],
  zh: ["HSK", "HSKK", "TOCFL"],
};

export const LEVELS_BY_CERTIFICATE: Record<string, string[]> = {
  CEFR: ["A1", "A2", "B1", "B2", "C1", "C2"],
  IELTS: ["Band 4.5", "Band 5.0", "Band 5.5", "Band 6.0", "Band 6.5", "Band 7.0", "Band 7.5+"],
  TOEIC: ["250-450", "450-600", "600-750", "750-900", "900+"],
  "TOEFL iBT": ["40-60", "60-80", "80-100", "100+"],
  "TOPIK I": ["Cấp 1", "Cấp 2"],
  "TOPIK II": ["Cấp 3", "Cấp 4", "Cấp 5", "Cấp 6"],
  JLPT: ["N5", "N4", "N3", "N2", "N1"],
  "NAT-TEST": ["5Q", "4Q", "3Q", "2Q", "1Q"],
  HSK: ["HSK 1", "HSK 2", "HSK 3", "HSK 4", "HSK 5", "HSK 6", "HSK 7-9"],
  HSKK: ["Sơ cấp", "Trung cấp", "Cao cấp"],
  TOCFL: ["Band A", "Band B", "Band C"],
};

export const TOPIC_SUGGESTIONS: string[] = [
  "Giao tiếp hằng ngày",
  "Gia đình & bạn bè",
  "Ăn uống",
  "Mua sắm",
  "Du lịch & giao thông",
  "Sức khỏe",
  "Công việc & văn phòng",
  "Kinh doanh",
  "Học thuật",
  "Công nghệ",
  "Thời tiết & thiên nhiên",
  "Ngữ pháp cơ bản",
];

export const KIND_LABELS = {
  vocab: "Từ vựng",
  grammar: "Ngữ pháp",
  mixed: "Từ vựng + Ngữ pháp",
} as const;

export function allCertificates(): string[] {
  return Array.from(new Set(Object.values(CERTIFICATES).flat()));
}

export function levelSuggestions(certificate: string): string[] {
  return LEVELS_BY_CERTIFICATE[certificate] ?? [];
}

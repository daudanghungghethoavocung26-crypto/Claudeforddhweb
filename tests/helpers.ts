import type { Card } from "../src/domain/model.ts";

export const SAMPLE_CARDS: Card[] = [
  {
    id: "test-card-1",
    deckId: "test-deck",
    language: "en",
    term: "hypothesis",
    meaning: "giả thuyết",
    phonetic: "/haɪˈpɑːθəsɪs/",
    exampleSentence: "A strong hypothesis is testable.",
    exampleTranslation: "Một giả thuyết mạnh có thể kiểm chứng được.",
    distractors: ["kết luận", "dữ liệu", "báo cáo"],
  },
  {
    id: "test-card-2",
    deckId: "test-deck",
    language: "en",
    term: "specimen",
    meaning: "mẫu vật",
    phonetic: "/ˈspesɪmən/",
    exampleSentence: "The specimen was preserved carefully.",
    exampleTranslation: "Mẫu vật được bảo quản cẩn thận.",
    distractors: ["kính hiển vi", "thuốc thử", "ống nghiệm"],
  },
  {
    id: "test-card-3",
    deckId: "test-deck",
    language: "en",
    term: "analysis",
    meaning: "phân tích",
    phonetic: "/əˈnæləsɪs/",
    exampleSentence: "Data analysis confirmed the trend.",
    exampleTranslation: "Phân tích dữ liệu xác nhận xu hướng.",
    distractors: ["thu thập", "tổng hợp", "dự báo"],
  },
];

export function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

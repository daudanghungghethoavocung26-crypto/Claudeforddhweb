import { z } from "zod";

export type Language = "en" | "ko" | "ja" | "zh";

export const LANGUAGE_LABELS: Record<Language, string> = {
  en: "Tiếng Anh",
  ko: "Tiếng Hàn",
  ja: "Tiếng Nhật",
  zh: "Tiếng Trung",
};

/** Loại nội dung: từ vựng hoặc điểm ngữ pháp (term = mẫu câu). */
export const ContentKindSchema = z.enum(["vocab", "grammar"]);
export type ContentKind = z.infer<typeof ContentKindSchema>;

/** Nguồn gốc nội dung: đóng gói sẵn trong ứng dụng hoặc người dùng nhập từ tệp. */
export const ContentSourceSchema = z.enum(["bundled", "import"]);

export const CardSchema = z.object({
  id: z.string(),
  deckId: z.string(),
  language: z.enum(["en", "ko", "ja", "zh"]),
  term: z.string().min(1),
  meaning: z.string().min(1),
  phonetic: z.string().default(""),
  exampleSentence: z.string().default(""),
  exampleTranslation: z.string().default(""),
  distractors: z.array(z.string()).default([]),
  // Các trường dưới đây thêm ở v1.3, đều tùy chọn để dữ liệu và bản sao lưu cũ vẫn hợp lệ.
  kind: ContentKindSchema.optional(),
  note: z.string().optional(),
  altAnswers: z.array(z.string()).optional(),
  tags: z.array(z.string()).optional(),
  source: ContentSourceSchema.optional(),
});

export type Card = z.infer<typeof CardSchema>;

export const DeckSchema = z.object({
  id: z.string(),
  title: z.string().min(1),
  language: z.enum(["en", "ko", "ja", "zh"]),
  description: z.string().default(""),
  cardCount: z.number().nonnegative(),
  // Phân loại nội dung (v1.3, tùy chọn).
  kind: z.enum(["vocab", "grammar", "mixed"]).optional(),
  certificate: z.string().optional(),
  level: z.string().optional(),
  topic: z.string().optional(),
  source: ContentSourceSchema.optional(),
});

export type Deck = z.infer<typeof DeckSchema>;

export const ReviewReceiptSchema = z.object({
  id: z.string(),
  cardId: z.string(),
  sessionId: z.string(),
  timestamp: z.string(),
  outcome: z.enum(["correct", "hard", "again"]),
  intervalDays: z.number(),
  repetitions: z.number(),
  easeFactor: z.number(),
  nextReviewDate: z.string(),
});

export type ReviewReceipt = z.infer<typeof ReviewReceiptSchema>;

export const SrsItemSchema = z.object({
  cardId: z.string(),
  repetitions: z.number().default(0),
  intervalDays: z.number().default(0),
  easeFactor: z.number().default(2.5),
  nextReviewDate: z.string(),
  lastReviewedAt: z.string().nullable().default(null),
  lapseCount: z.number().default(0),
});

export type SrsItem = z.infer<typeof SrsItemSchema>;

export type ReviewOutcome = ReviewReceipt["outcome"];

export type LearningStep = "context" | "recognition" | "recall" | "retry";

export const SessionLimitSchema = z.union([
  z.literal(3),
  z.literal(6),
  z.literal(10),
]);

export type SessionLimit = z.infer<typeof SessionLimitSchema>;

export const LearningSessionSchema = z.object({
  id: z.string(),
  deckId: z.string(),
  language: z.enum(["en", "ko", "ja", "zh"]),
  cardLimit: SessionLimitSchema,
  cardIds: z.array(z.string()),
  currentIndex: z.number().nonnegative(),
  currentStep: z.enum(["context", "recognition", "recall", "retry"]),
  consecutiveErrors: z.number().default(0),
  /** Chế độ phiên: học mới (mặc định) hoặc ôn tập (bắt đầu bằng gọi nhớ). */
  mode: z.enum(["learn", "review"]).optional(),
  /** Số lỗi cộng dồn của từng thẻ trong phiên; dùng để chấm chất lượng nhớ. */
  cardMistakes: z.record(z.string(), z.number()).optional(),
  completedCardIds: z.array(z.string()).default([]),
  receipts: z.array(ReviewReceiptSchema).default([]),
  isComplete: z.boolean().default(false),
  startedAt: z.string(),
  updatedAt: z.string(),
});

export type LearningSessionState = z.infer<typeof LearningSessionSchema>;

export const BackupPayloadSchema = z.object({
  schemaVersion: z.literal(1),
  exportedAt: z.string(),
  cards: z.array(CardSchema),
  decks: z.array(DeckSchema),
  srs: z.array(SrsItemSchema),
  receipts: z.array(ReviewReceiptSchema),
  sessions: z.array(LearningSessionSchema),
});

export type BackupPayload = z.infer<typeof BackupPayloadSchema>;

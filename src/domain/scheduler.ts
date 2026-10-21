import type { ReviewOutcome, ReviewReceipt, SrsItem } from "./model.ts";
import { addDaysLocal } from "./dates.ts";

export interface SrsCalculationInput {
  item: SrsItem;
  outcome: ReviewOutcome;
  sessionId: string;
  now?: Date;
}

export interface SrsCalculationResult {
  updatedItem: SrsItem;
  receipt: ReviewReceipt;
}

/** Số lỗi tối đa còn tính là "khó"; từ mức này trở lên coi như quên. */
export const HARD_MISTAKE_LIMIT = 2;

/**
 * Chuyển số lỗi của một thẻ trong phiên thành chất lượng nhớ:
 * - 0 lỗi: nhớ ngay (correct)
 * - 1–2 lỗi: nhớ nhưng khó (hard)
 * - 3 lỗi trở lên hoặc bấm "không nhớ": quên (again)
 */
export function outcomeFromMistakes(mistakes: number): ReviewOutcome {
  if (mistakes <= 0) return "correct";
  if (mistakes <= HARD_MISTAKE_LIMIT) return "hard";
  return "again";
}

/**
 * Lịch ôn lấy cảm hứng từ SM-2, hàm thuần.
 * - correct: lần 1 → 1 ngày, lần 2 → 3 ngày, sau đó interval × ease; ease +0.1
 * - hard: không tăng số lần lặp; interval giữ ở 1 ngày (hoặc ×1.2 nếu đã lặp ≥ 2); ease −0.15
 * - again: về 1 ngày, tính một lần quên; ease −0.2
 * Ngày hẹn tính theo lịch địa phương của thiết bị.
 */
export function calculateSrsReview(input: SrsCalculationInput): SrsCalculationResult {
  const { item, outcome, sessionId, now = new Date() } = input;
  const nowIso = now.toISOString();

  let repetitions = item.repetitions;
  let intervalDays = item.intervalDays;
  let easeFactor = item.easeFactor;
  let lapseCount = item.lapseCount;

  if (outcome === "correct") {
    if (repetitions === 0) {
      intervalDays = 1;
    } else if (repetitions === 1) {
      intervalDays = 3;
    } else {
      intervalDays = Math.max(1, Math.round(intervalDays * easeFactor));
    }
    repetitions += 1;
    easeFactor = Math.max(1.3, Number((easeFactor + 0.1).toFixed(2)));
  } else if (outcome === "hard") {
    intervalDays = repetitions < 2 ? 1 : Math.max(1, Math.round(intervalDays * 1.2));
    easeFactor = Math.max(1.3, Number((easeFactor - 0.15).toFixed(2)));
  } else {
    repetitions = 0;
    intervalDays = 1;
    lapseCount += 1;
    easeFactor = Math.max(1.3, Number((easeFactor - 0.2).toFixed(2)));
  }

  const nextReviewDate = addDaysLocal(now, intervalDays);

  const updatedItem: SrsItem = {
    cardId: item.cardId,
    repetitions,
    intervalDays,
    easeFactor,
    nextReviewDate,
    lastReviewedAt: nowIso,
    lapseCount,
  };

  // Mã biên nhận xác định theo (phiên, thẻ): bấm trùng không thể tạo hai biên nhận.
  const receipt: ReviewReceipt = {
    id: `receipt-${sessionId}-${item.cardId}`,
    cardId: item.cardId,
    sessionId,
    timestamp: nowIso,
    outcome,
    intervalDays,
    repetitions,
    easeFactor,
    nextReviewDate,
  };

  return { updatedItem, receipt };
}

const OUTCOME_SCORE: Record<ReviewOutcome, number> = { correct: 1, hard: 0.5, again: 0 };

/**
 * Chỉ số ôn tập ước tính từ lịch sử biên nhận thật: đúng = 1, khó = 0,5, quên = 0,
 * có trọng số theo độ sâu lặp lại của thẻ. Không đủ dữ liệu thì trả null.
 */
export function calculateRetentionEstimate(items: SrsItem[], receipts: ReviewReceipt[]): number | null {
  if (receipts.length === 0 || items.length === 0) {
    return null;
  }

  const reviewedItems = items.filter((item) => item.lastReviewedAt !== null);
  if (reviewedItems.length === 0) {
    return null;
  }

  let totalWeight = 0;
  let weightedScore = 0;

  for (const item of reviewedItems) {
    const cardReceipts = receipts.filter((r) => r.cardId === item.cardId);
    if (cardReceipts.length === 0) continue;

    const ratio =
      cardReceipts.reduce((sum, r) => sum + OUTCOME_SCORE[r.outcome], 0) / cardReceipts.length;

    const weight = Math.min(item.repetitions + 1, 5);
    weightedScore += ratio * weight;
    totalWeight += weight;
  }

  if (totalWeight === 0) {
    return null;
  }

  return Math.round((weightedScore / totalWeight) * 100);
}

import type { Card, LearningSessionState, SessionLimit, SrsItem } from "./model.ts";
import { localDateString } from "./dates.ts";
import { isAcceptedAnswer, normalizeAnswer } from "./answers.ts";

/** Giữ lại tên cũ để mã gọi cũ không vỡ. */
export const normalizeInput = normalizeAnswer;

export type SessionPriority = "new-first" | "due-first";

export interface SelectSessionCardsOptions {
  /** Các thẻ ứng viên (đã lọc theo bộ hoặc ngôn ngữ). */
  cards: readonly Card[];
  srsItems: readonly SrsItem[];
  limit: number;
  /** Ngày hôm nay theo lịch địa phương; mặc định lấy từ đồng hồ thiết bị. */
  today?: string;
  priority?: SessionPriority;
}

/**
 * Chọn thẻ cho phiên học thay vì luôn lấy N thẻ đầu của bộ:
 * - new-first (học bộ): từ mới → từ đến hạn → từ sắp đến hạn (xếp theo ngày hẹn).
 * - due-first (học thông minh): từ đến hạn → từ mới → từ sắp đến hạn.
 * Thứ tự gốc trong bộ được giữ khi cùng nhóm, nên bài học đi theo lộ trình của người soạn.
 */
export function selectSessionCards(options: SelectSessionCardsOptions): Card[] {
  const { cards, srsItems, limit, priority = "new-first" } = options;
  const today = options.today ?? localDateString();
  const srsByCard = new Map(srsItems.map((item) => [item.cardId, item]));

  const fresh: Card[] = [];
  const due: Array<{ card: Card; date: string }> = [];
  const upcoming: Array<{ card: Card; date: string }> = [];

  for (const card of cards) {
    const srs = srsByCard.get(card.id);
    if (!srs || srs.lastReviewedAt === null) {
      fresh.push(card);
    } else if (srs.nextReviewDate <= today) {
      due.push({ card, date: srs.nextReviewDate });
    } else {
      upcoming.push({ card, date: srs.nextReviewDate });
    }
  }

  const byDate = (a: { date: string }, b: { date: string }) => a.date.localeCompare(b.date);
  due.sort(byDate);
  upcoming.sort(byDate);

  const dueCards = due.map((entry) => entry.card);
  const upcomingCards = upcoming.map((entry) => entry.card);
  const ordered =
    priority === "due-first"
      ? [...dueCards, ...fresh, ...upcomingCards]
      : [...fresh, ...dueCards, ...upcomingCards];

  return ordered.slice(0, limit);
}

export interface SessionInitOptions {
  deckId: string;
  language: "en" | "ko" | "ja" | "zh";
  cards: Card[];
  limit: SessionLimit;
  sessionId?: string;
  /** Nếu có, danh sách thẻ được đóng băng theo đúng thứ tự này (bỏ qua lọc bộ). */
  cardIds?: string[];
  /** Nếu có, thẻ được chọn theo lịch ôn thay vì lấy N thẻ đầu. */
  srsItems?: SrsItem[];
  mode?: "learn" | "review";
}

export function startLearningSession(options: SessionInitOptions): LearningSessionState {
  const { deckId, language, cards, limit, sessionId, cardIds, srsItems, mode = "learn" } = options;

  let selectedIds: string[];
  if (cardIds) {
    selectedIds = cardIds;
  } else {
    const inDeck = cards.filter((c) => c.deckId === deckId);
    selectedIds = srsItems
      ? selectSessionCards({ cards: inDeck, srsItems, limit }).map((c) => c.id)
      : inDeck.slice(0, limit).map((c) => c.id);
  }

  const now = new Date().toISOString();

  return {
    id: sessionId ?? `session-${deckId}-${Date.now()}`,
    deckId,
    language,
    cardLimit: limit,
    cardIds: selectedIds,
    currentIndex: 0,
    // Ôn tập bắt đầu bằng gọi nhớ: không cho xem đáp án trước.
    currentStep: mode === "review" ? "recall" : "context",
    consecutiveErrors: 0,
    mode,
    cardMistakes: {},
    completedCardIds: [],
    receipts: [],
    isComplete: selectedIds.length === 0,
    startedAt: now,
    updatedAt: now,
  };
}

function withMistake(session: LearningSessionState, cardId: string, amount = 1): Record<string, number> {
  const current = session.cardMistakes ?? {};
  return { ...current, [cardId]: (current[cardId] ?? 0) + amount };
}

export function mistakesForCard(session: LearningSessionState, cardId: string): number {
  return session.cardMistakes?.[cardId] ?? 0;
}

export interface RecognitionSubmissionResult {
  nextState: LearningSessionState;
  isCorrect: boolean;
  expectedMeaning: string;
}

export function submitRecognition(
  session: LearningSessionState,
  card: Card,
  chosenMeaning: string
): RecognitionSubmissionResult {
  const isCorrect = chosenMeaning.trim().toLowerCase() === card.meaning.trim().toLowerCase();
  const now = new Date().toISOString();

  if (isCorrect) {
    return {
      nextState: {
        ...session,
        currentStep: "recall",
        consecutiveErrors: 0,
        updatedAt: now,
      },
      isCorrect: true,
      expectedMeaning: card.meaning,
    };
  }

  const errors = session.consecutiveErrors + 1;
  const fallbackToContext = errors >= 3;

  return {
    nextState: {
      ...session,
      currentStep: fallbackToContext ? "context" : "retry",
      consecutiveErrors: fallbackToContext ? 0 : errors,
      cardMistakes: withMistake(session, card.id),
      updatedAt: now,
    },
    isCorrect: false,
    expectedMeaning: card.meaning,
  };
}

export interface RecallSubmissionResult {
  nextState: LearningSessionState;
  isCorrect: boolean;
  expectedTerm: string;
  cardCompleted: boolean;
  sessionCompleted: boolean;
}

export function submitRecall(
  session: LearningSessionState,
  card: Card,
  typedTerm: string
): RecallSubmissionResult {
  const isCorrect = isAcceptedAnswer(card, typedTerm);
  const now = new Date().toISOString();

  if (isCorrect) {
    const newCompleted = [...session.completedCardIds, card.id];
    const nextIndex = session.currentIndex + 1;
    const isSessionDone = nextIndex >= session.cardIds.length;

    return {
      nextState: {
        ...session,
        currentIndex: isSessionDone ? session.currentIndex : nextIndex,
        // Từ kế tiếp: học mới bắt đầu bằng ngữ cảnh, ôn tập bắt đầu bằng gọi nhớ.
        currentStep: session.mode === "review" ? "recall" : "context",
        consecutiveErrors: 0,
        completedCardIds: newCompleted,
        isComplete: isSessionDone,
        updatedAt: now,
      },
      isCorrect: true,
      expectedTerm: card.term,
      cardCompleted: true,
      sessionCompleted: isSessionDone,
    };
  }

  const errors = session.consecutiveErrors + 1;
  const fallbackToContext = errors >= 3;

  return {
    nextState: {
      ...session,
      currentStep: fallbackToContext ? "context" : "retry",
      consecutiveErrors: fallbackToContext ? 0 : errors,
      cardMistakes: withMistake(session, card.id),
      updatedAt: now,
    },
    isCorrect: false,
    expectedTerm: card.term,
    cardCompleted: false,
    sessionCompleted: false,
  };
}

/**
 * Người học bấm "Không nhớ — xem đáp án": coi như quên (tính đủ mức "again"),
 * cho xem lại từ rồi học lại đúng quy trình.
 */
export function revealAnswer(session: LearningSessionState, card: Card): LearningSessionState {
  return {
    ...session,
    currentStep: "context",
    consecutiveErrors: 0,
    cardMistakes: withMistake(session, card.id, 3),
    updatedAt: new Date().toISOString(),
  };
}

export function advanceFromContext(session: LearningSessionState): LearningSessionState {
  return {
    ...session,
    currentStep: "recognition",
    updatedAt: new Date().toISOString(),
  };
}

export function retryCurrentCard(session: LearningSessionState): LearningSessionState {
  return {
    ...session,
    currentStep: "recognition",
    updatedAt: new Date().toISOString(),
  };
}

import { useState, useEffect, useMemo, useCallback, useRef, type FC, type FormEvent } from "react";
import type { Card, LearningSessionState, ReviewOutcome, SrsItem } from "../domain/model.ts";
import {
  advanceFromContext,
  mistakesForCard,
  retryCurrentCard,
  revealAnswer,
  submitRecall,
  submitRecognition,
} from "../domain/learning.ts";
import { calculateSrsReview, outcomeFromMistakes } from "../domain/scheduler.ts";
import { buildChoices } from "../domain/choices.ts";
import { maskTermInSentence } from "../domain/answers.ts";
import { localDateString } from "../domain/dates.ts";
import { repository } from "../storage/repository.ts";
import { Icon } from "./Icon.tsx";
import { playPronunciation } from "./speech.ts";

interface LearningViewProps {
  session: LearningSessionState;
  allCards: Card[];
  allSrsItems: SrsItem[];
  focusMode: boolean;
  onToggleFocusMode: () => void;
  onPauseSession: () => void;
  onFinishSession: () => void;
  onViewSchedule: () => void;
}

const OUTCOME_LABEL: Record<ReviewOutcome, string> = {
  correct: "Nhớ ngay",
  hard: "Còn khó",
  again: "Cần học lại",
};

export const LearningView: FC<LearningViewProps> = ({
  session: initialSession,
  allCards,
  allSrsItems,
  focusMode,
  onToggleFocusMode,
  onPauseSession,
  onFinishSession,
  onViewSchedule,
}) => {
  const [session, setSession] = useState<LearningSessionState>(initialSession);
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [choiceFeedback, setChoiceFeedback] = useState<"correct" | "wrong" | null>(null);
  const [typedRecall, setTypedRecall] = useState<string>("");
  const [recallFeedback, setRecallFeedback] = useState<"correct" | "wrong" | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  /** Khóa gửi: chặn bấm Enter hai lần trước khi bước học kịp đổi. */
  const submittingRef = useRef(false);

  useEffect(() => {
    setSession(initialSession);
  }, [initialSession]);

  const currentCard = useMemo(() => {
    const cardId = session.cardIds[session.currentIndex];
    return allCards.find((c) => c.id === cardId) ?? null;
  }, [session.cardIds, session.currentIndex, allCards]);

  const currentMistakes = currentCard ? mistakesForCard(session, currentCard.id) : 0;

  // Thứ tự đáp án được xáo thật sự; đổi sau mỗi lần sai để không thể nhớ vị trí.
  const choices = useMemo(() => {
    if (!currentCard) return [];
    return buildChoices({
      card: currentCard,
      pool: allCards,
      seed: `${session.id}|${currentCard.id}|${currentMistakes}`,
    });
  }, [currentCard, allCards, session.id, currentMistakes]);

  const maskedExample = useMemo(
    () => (currentCard ? maskTermInSentence(currentCard.exampleSentence, currentCard.term) : null),
    [currentCard]
  );

  // Reset local state when card or step changes
  useEffect(() => {
    setSelectedChoice(null);
    setChoiceFeedback(null);
    setTypedRecall("");
    setRecallFeedback(null);
    submittingRef.current = false;
  }, [session.currentIndex, session.currentStep]);

  const handleChooseOption = useCallback(
    (option: string) => {
      if (selectedChoice !== null || !currentCard || submittingRef.current) return;
      submittingRef.current = true;
      setSelectedChoice(option);

      const result = submitRecognition(session, currentCard, option);
      setChoiceFeedback(result.isCorrect ? "correct" : "wrong");

      setTimeout(async () => {
        setSession(result.nextState);
        try {
          await repository.saveSession(result.nextState);
        } catch {
          setSaveError("Không lưu được tiến trình. Hãy sao lưu dữ liệu và thử lại.");
        }
      }, 650);
    },
    [selectedChoice, currentCard, session]
  );

  // Keyboard shortcut listener for options (1, 2, 3, 4) in recognition step
  useEffect(() => {
    if (session.currentStep !== "recognition" || selectedChoice !== null) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const num = parseInt(e.key, 10);
      if (num >= 1 && num <= choices.length) {
        const option = choices[num - 1];
        if (option) {
          handleChooseOption(option);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [session.currentStep, selectedChoice, choices, handleChooseOption]);

  // Completion View
  if (!currentCard || session.isComplete) {
    const completedCards = session.completedCardIds
      .map((id) => allCards.find((c) => c.id === id))
      .filter((c): c is Card => c !== undefined);
    const receiptByCard = new Map(session.receipts.map((r) => [r.cardId, r]));
    const firstTry = session.receipts.filter((r) => r.outcome === "correct").length;
    const needsMore = session.receipts.filter((r) => r.outcome !== "correct").length;

    return (
      <div className="learning-workspace">
        <div className="study-card completion-banner">
          <div className="completion-icon" aria-hidden="true">
            <Icon name="check" size={32} />
          </div>
          <h2 className="completion-title">Hoàn thành phiên học!</h2>
          <p className="completion-lead">
            Bạn đã hoàn tất {completedCards.length} thẻ. Lịch ôn của từng thẻ được tính theo số lỗi thật trong phiên.
          </p>

          <div className="completion-stats-row">
            <div className="completion-stat-card">
              <div className="completion-stat-val">{completedCards.length}</div>
              <div className="completion-stat-label">Thẻ đã hoàn tất</div>
            </div>
            <div className="completion-stat-card">
              <div className="completion-stat-val">
                {firstTry}/{session.receipts.length}
              </div>
              <div className="completion-stat-label">Nhớ ngay lần đầu</div>
            </div>
            <div className="completion-stat-card">
              <div className="completion-stat-val">{needsMore}</div>
              <div className="completion-stat-label">Cần ôn lại sớm</div>
            </div>
          </div>

          <div className="word-recap-list">
            <h3 className="recap-heading">Thẻ trong phiên</h3>
            {completedCards.map((card) => {
              const receipt = receiptByCard.get(card.id);
              return (
                <div key={card.id} className="word-recap-item">
                  <div className="recap-term">
                    <button
                      type="button"
                      className="btn-speaker"
                      onClick={() => playPronunciation(card.term, card.language)}
                      title="Nghe phát âm"
                      aria-label={`Nghe phát âm từ ${card.term}`}
                    >
                      <Icon name="volume" size={14} />
                    </button>
                    <strong>{card.term}</strong>
                    <span className="recap-phonetic">{card.phonetic}</span>
                  </div>
                  <div className="recap-meaning">{card.meaning}</div>
                  {receipt && (
                    <span className={`outcome-chip outcome-${receipt.outcome}`}>
                      {OUTCOME_LABEL[receipt.outcome]} · ôn {receipt.nextReviewDate}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          <div className="completion-actions">
            <button type="button" className="btn-secondary" onClick={onViewSchedule}>
              <Icon name="calendar" size={16} />
              <span>Xem lịch ôn tập</span>
            </button>
            <button type="button" className="btn-primary" onClick={onFinishSession} autoFocus>
              <span>Về trang Hôm nay</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const progressPercent = Math.round((session.completedCardIds.length / session.cardIds.length) * 100);
  const isGrammar = (currentCard.kind ?? "vocab") === "grammar";
  const isReview = session.mode === "review";
  const acceptsPhonetic =
    (currentCard.language === "zh" || currentCard.language === "ja") && currentCard.phonetic.trim().length > 0;

  const handleAdvanceContext = async () => {
    const nextState = advanceFromContext(session);
    setSession(nextState);
    await repository.saveSession(nextState);
  };

  const handleRecallSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!typedRecall.trim() || submittingRef.current) return;
    submittingRef.current = true;

    const result = submitRecall(session, currentCard, typedRecall);
    setRecallFeedback(result.isCorrect ? "correct" : "wrong");

    if (result.isCorrect) {
      const existingSrs = allSrsItems.find((s) => s.cardId === currentCard.id) ?? {
        cardId: currentCard.id,
        repetitions: 0,
        intervalDays: 0,
        easeFactor: 2.5,
        nextReviewDate: localDateString(),
        lastReviewedAt: null,
        lapseCount: 0,
      };

      const { updatedItem, receipt } = calculateSrsReview({
        item: existingSrs,
        outcome: outcomeFromMistakes(mistakesForCard(session, currentCard.id)),
        sessionId: session.id,
      });

      const nextSessionWithReceipt: LearningSessionState = {
        ...result.nextState,
        receipts: [...session.receipts, receipt],
      };

      try {
        await repository.commitCardReview(receipt, updatedItem, nextSessionWithReceipt);
      } catch {
        setSaveError("Không ghi được lịch ôn. Hãy sao lưu dữ liệu rồi thử lại.");
        setRecallFeedback(null);
        submittingRef.current = false;
        return;
      }

      setTimeout(() => {
        setSession(nextSessionWithReceipt);
      }, 550);
    } else {
      setTimeout(async () => {
        setSession(result.nextState);
        try {
          await repository.saveSession(result.nextState);
        } catch {
          setSaveError("Không lưu được tiến trình. Hãy sao lưu dữ liệu và thử lại.");
        }
      }, 650);
    }
  };

  const handleRetryCard = async () => {
    const nextState = retryCurrentCard(session);
    setSession(nextState);
    await repository.saveSession(nextState);
  };

  const handleGiveUp = async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    const nextState = revealAnswer(session, currentCard);
    setSession(nextState);
    await repository.saveSession(nextState);
  };

  const kindLabel = isGrammar ? "Ngữ pháp" : "Từ vựng";

  return (
    <div className="learning-workspace">
      {/* Top Bar with Pause, Progress and Focus Toggle */}
      <div className="learning-top-bar">
        <button
          type="button"
          className="btn-ghost"
          onClick={onPauseSession}
          aria-label="Tạm dừng phiên và lưu tiến trình"
        >
          <Icon name="arrow-left" size={16} />
          <span>Tạm dừng</span>
        </button>

        <span className="step-counter-text">
          {isReview && <span className="mode-pill">Ôn tập</span>} Thẻ <strong>{session.currentIndex + 1}</strong> /{" "}
          {session.cardIds.length}
        </span>

        <button
          type="button"
          className="btn-ghost"
          onClick={onToggleFocusMode}
          title={focusMode ? "Thoát chế độ tập trung" : "Thu gọn điều hướng để tập trung"}
          aria-label={focusMode ? "Thoát tập trung" : "Chế độ tập trung"}
        >
          <Icon name={focusMode ? "minimize" : "maximize"} size={16} />
          <span className="utility-label">{focusMode ? "Thoát" : "Tập trung"}</span>
        </button>
      </div>

      {focusMode && (
        <div className="focus-banner">
          <span>Chế độ Tập trung đang bật. Không có yếu tố gây xao nhãng.</span>
          <button type="button" className="btn-ghost compact" onClick={onToggleFocusMode}>
            Hiện lại thanh điều hướng
          </button>
        </div>
      )}

      {saveError && (
        <div className="alert-box error" role="alert">
          <Icon name="x" size={18} />
          <span>{saveError}</span>
        </div>
      )}

      {/* Progress Track */}
      <div
        className="learning-progress-track"
        role="progressbar"
        aria-valuenow={progressPercent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Tiến độ hoàn thành phiên"
      >
        <div className="learning-progress-fill" style={{ width: `${progressPercent}%` }} />
      </div>

      {/* STEP 1: CONTEXT */}
      {session.currentStep === "context" && (
        <article className="study-card">
          <div className="study-step-badge">
            <Icon name="book" size={14} />
            <span>
              Chặng 1: Hiểu {isGrammar ? "mẫu câu" : "từ"} trong ngữ cảnh
            </span>
            <span className="kind-tag">{kindLabel}</span>
          </div>

          <div className="term-pronunciation-row">
            <h2 className="study-term">{currentCard.term}</h2>
            <button
              type="button"
              className="btn-speaker"
              onClick={() => playPronunciation(currentCard.term, currentCard.language)}
              title="Nghe phát âm chuẩn"
              aria-label={`Nghe phát âm ${currentCard.term}`}
            >
              <Icon name="volume" size={20} />
            </button>
          </div>

          {currentCard.phonetic && <p className="study-phonetic">{currentCard.phonetic}</p>}

          <p className="study-meaning">{currentCard.meaning}</p>

          {currentCard.exampleSentence && (
            <div className="study-context-box">
              <p className="context-sentence">“{currentCard.exampleSentence}”</p>
              {currentCard.exampleTranslation && (
                <p className="context-translation">{currentCard.exampleTranslation}</p>
              )}
            </div>
          )}

          {currentCard.note && (
            <div className="study-note">
              <Icon name="sparkles" size={14} />
              <span>{currentCard.note}</span>
            </div>
          )}

          <button type="button" className="btn-primary btn-block" onClick={handleAdvanceContext} autoFocus>
            <span>Đã hiểu — Tiếp tục nhận diện</span>
            <Icon name="play" size={16} />
          </button>
        </article>
      )}

      {/* STEP 2: RECOGNITION (Multiple Choice) */}
      {session.currentStep === "recognition" && (
        <article className="study-card">
          <div className="study-step-badge">
            <Icon name="sparkles" size={14} />
            <span>Chặng 2: Nhận diện nghĩa chuẩn</span>
            <span className="kind-tag">{kindLabel}</span>
          </div>

          <div className="term-pronunciation-row">
            <h2 className="study-term">{currentCard.term}</h2>
            <button
              type="button"
              className="btn-speaker"
              onClick={() => playPronunciation(currentCard.term, currentCard.language)}
              title="Nghe phát âm"
              aria-label={`Nghe phát âm ${currentCard.term}`}
            >
              <Icon name="volume" size={20} />
            </button>
          </div>

          {currentCard.phonetic && <p className="study-phonetic">{currentCard.phonetic}</p>}

          <p className="step-instruction">Chọn nghĩa tương ứng (hoặc bấm phím số 1 – {choices.length}):</p>

          <div className="choice-grid">
            {choices.map((option, idx) => {
              let choiceClass = "choice-btn";
              if (selectedChoice === option) {
                choiceClass += choiceFeedback === "correct" ? " selected-correct" : " selected-wrong";
              }
              return (
                <button
                  key={option}
                  type="button"
                  className={choiceClass}
                  onClick={() => handleChooseOption(option)}
                  disabled={selectedChoice !== null}
                >
                  <span className="choice-key-num" aria-hidden="true">
                    {idx + 1}
                  </span>
                  <span className="choice-text">{option}</span>
                </button>
              );
            })}
          </div>
        </article>
      )}

      {/* STEP 3: RECALL (Typing Input) */}
      {session.currentStep === "recall" && (
        <article className="study-card">
          <div className="study-step-badge">
            <Icon name="check" size={14} />
            <span>{isReview ? "Ôn tập: gọi nhớ" : "Chặng 3: Gọi nhớ chủ động"}</span>
            <span className="kind-tag">{kindLabel}</span>
          </div>

          <p className="step-instruction">{isGrammar ? "Ý nghĩa của mẫu câu:" : "Nghĩa tiếng Việt:"}</p>
          <h2 className="study-meaning recall-meaning">{currentCard.meaning}</h2>

          {(maskedExample || currentCard.exampleTranslation) && (
            <div className="study-context-box">
              {maskedExample && <p className="context-sentence">“{maskedExample}”</p>}
              {currentCard.exampleTranslation && (
                <p className="context-translation">Gợi ý ngữ cảnh: {currentCard.exampleTranslation}</p>
              )}
            </div>
          )}

          <form ref={formRef} className="recall-form" onSubmit={handleRecallSubmit}>
            <div className="recall-input-wrapper">
              <input
                type="text"
                className={`recall-input ${recallFeedback === "wrong" ? "error" : ""}`}
                placeholder={isGrammar ? "Gõ lại mẫu câu còn thiếu..." : "Gõ lại từ bằng ngoại ngữ..."}
                value={typedRecall}
                onChange={(e) => setTypedRecall(e.target.value)}
                onFocus={() => {
                  if (formRef.current && typeof window !== "undefined") {
                    setTimeout(() => {
                      formRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
                    }, 120);
                  }
                }}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck="false"
                disabled={recallFeedback === "correct"}
                aria-label="Gõ lại từ mục tiêu bằng ngoại ngữ"
              />
            </div>

            {acceptsPhonetic && (
              <p className="input-hint">Có thể gõ chữ gốc hoặc phiên âm (không cần dấu thanh).</p>
            )}

            {recallFeedback === "correct" && (
              <div className="recall-feedback success">Chính xác! Đã lưu lịch ôn tập.</div>
            )}
            {recallFeedback === "wrong" && (
              <div className="recall-feedback error">Chưa chính xác. Hệ thống sẽ cho bạn luyện lại.</div>
            )}

            <button
              type="submit"
              className="btn-primary btn-block"
              disabled={!typedRecall.trim() || recallFeedback !== null}
            >
              <span>Kiểm tra đáp án (Enter)</span>
            </button>

            <button
              type="button"
              className="btn-ghost btn-block give-up-btn"
              onClick={handleGiveUp}
              disabled={recallFeedback !== null}
            >
              <span>Không nhớ — xem đáp án</span>
            </button>
          </form>
        </article>
      )}

      {/* STEP 4: RETRY */}
      {session.currentStep === "retry" && (
        <article className="study-card">
          <div className="study-step-badge retry">
            <Icon name="rotate" size={14} />
            <span>Luyện tập lại</span>
          </div>

          <p className="step-instruction">Cần củng cố:</p>

          <div className="term-pronunciation-row">
            <h2 className="study-term">{currentCard.term}</h2>
            <button
              type="button"
              className="btn-speaker"
              onClick={() => playPronunciation(currentCard.term, currentCard.language)}
              title="Nghe phát âm"
              aria-label={`Nghe phát âm ${currentCard.term}`}
            >
              <Icon name="volume" size={20} />
            </button>
          </div>

          <p className="study-meaning">{currentCard.meaning}</p>

          <p className="retry-note">
            Lỗi được tính vào lịch ôn (thẻ sẽ quay lại sớm hơn), nhưng không trừ điểm hay phạt. Hãy nhìn kỹ rồi thử lại.
          </p>

          <button type="button" className="btn-primary btn-block" onClick={handleRetryCard} autoFocus>
            <Icon name="rotate" size={16} />
            <span>Thử lại nhận diện</span>
          </button>
        </article>
      )}
    </div>
  );
};

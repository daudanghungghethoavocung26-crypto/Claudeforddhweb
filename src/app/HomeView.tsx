import { useMemo, useState, type FC } from "react";
import {
  LANGUAGE_LABELS,
  type Card,
  type Deck,
  type Language,
  type LearningSessionState,
  type SessionLimit,
  type SrsItem,
} from "../domain/model.ts";
import { localDateString } from "../domain/dates.ts";
import { KIND_LABELS } from "../content/taxonomy.ts";
import { Icon } from "./Icon.tsx";

interface HomeViewProps {
  decks: Deck[];
  selectedLanguage: Language;
  sessionLimit: SessionLimit;
  onSessionLimitChange: (limit: SessionLimit) => void;
  activeSession: LearningSessionState | null;
  onStartSession: (deckId: string) => void;
  onResumeSession: () => void;
  srsItems: SrsItem[];
  /** Có thể bỏ trống (ví dụ trong test); khi có, bộ gợi ý và tiến độ từng bộ được tính từ lịch ôn thật. */
  cards?: Card[];
  /** Số từ đến hạn của ngôn ngữ đang học; nếu không truyền sẽ tự đếm từ srsItems. */
  dueCount?: number;
  onNavigateTab?: (tab: "library" | "review" | "progress" | "content") => void;
  otherLanguageActiveSession?: LearningSessionState | null;
  onResumeOtherSession?: (session: LearningSessionState) => void;
}

const ESTIMATED_DURATIONS: Record<SessionLimit, string> = {
  3: "khoảng 3 – 5 phút",
  6: "khoảng 6 – 8 phút",
  10: "khoảng 10 – 12 phút",
};

interface DeckProgress {
  total: number;
  learned: number;
  fresh: number;
}

export const HomeView: FC<HomeViewProps> = ({
  decks,
  selectedLanguage,
  sessionLimit,
  onSessionLimitChange,
  activeSession,
  onStartSession,
  onResumeSession,
  srsItems,
  cards,
  dueCount,
  onNavigateTab,
  otherLanguageActiveSession,
  onResumeOtherSession,
}) => {
  const [certificateFilter, setCertificateFilter] = useState("all");
  const [kindFilter, setKindFilter] = useState("all");

  const languageDecks = useMemo(() => decks.filter((d) => d.language === selectedLanguage), [decks, selectedLanguage]);

  const progressByDeck = useMemo(() => {
    const map = new Map<string, DeckProgress>();
    if (!cards) return map;
    const learnedIds = new Set(srsItems.filter((s) => s.lastReviewedAt !== null).map((s) => s.cardId));
    for (const card of cards) {
      const entry = map.get(card.deckId) ?? { total: 0, learned: 0, fresh: 0 };
      entry.total += 1;
      if (learnedIds.has(card.id)) entry.learned += 1;
      else entry.fresh += 1;
      map.set(card.deckId, entry);
    }
    return map;
  }, [cards, srsItems]);

  const certificates = useMemo(
    () => Array.from(new Set(languageDecks.map((d) => d.certificate).filter((c): c is string => !!c))),
    [languageDecks]
  );
  const kinds = useMemo(
    () => Array.from(new Set(languageDecks.map((d) => d.kind ?? "vocab"))),
    [languageDecks]
  );

  const filteredDecks = languageDecks.filter(
    (d) =>
      (certificateFilter === "all" || d.certificate === certificateFilter) &&
      (kindFilter === "all" || (d.kind ?? "vocab") === kindFilter)
  );

  // Bộ gợi ý: bộ đầu tiên còn từ chưa học; nếu đã học hết thì bộ đầu tiên.
  const primaryDeck =
    filteredDecks.find((d) => (progressByDeck.get(d.id)?.fresh ?? 1) > 0) ?? filteredDecks[0] ?? languageDecks[0];

  const todayStr = localDateString();
  const due =
    dueCount ??
    srsItems.filter((item) => item.nextReviewDate <= todayStr && item.lastReviewedAt !== null).length;
  const learnedTotal = languageDecks.reduce((sum, d) => sum + (progressByDeck.get(d.id)?.learned ?? 0), 0);
  const cardTotal = languageDecks.reduce((sum, d) => sum + (progressByDeck.get(d.id)?.total ?? d.cardCount), 0);

  const hasActiveSession = activeSession && !activeSession.isComplete;
  const otherDeck = otherLanguageActiveSession
    ? decks.find((d) => d.id === otherLanguageActiveSession.deckId)
    : null;
  const otherDeckTitle = otherDeck?.title ?? (otherLanguageActiveSession?.mode === "review" ? "Ôn tập" : "Bộ từ vựng");

  return (
    <div className="home-view">
      {/* Notice for Paused Session in Another Language */}
      {otherLanguageActiveSession && onResumeOtherSession && (
        <aside
          className="alert-box info other-session-notice"
          role="status"
          aria-label="Thông báo phiên học tạm dừng ở ngôn ngữ khác"
        >
          <div className="notice-text">
            <Icon name="clock" size={20} />
            <span>
              Bạn có một phiên học <strong>{LANGUAGE_LABELS[otherLanguageActiveSession.language]}</strong> ({otherDeckTitle}) đang tạm dừng tại từ {otherLanguageActiveSession.currentIndex + 1}/{otherLanguageActiveSession.cardIds.length}.
            </span>
          </div>
          <button
            type="button"
            className="btn-secondary compact"
            onClick={() => onResumeOtherSession(otherLanguageActiveSession)}
          >
            Tiếp tục phiên này
          </button>
        </aside>
      )}

      {/* 1. PRIMARY HERO ACTION CARD */}
      <section className="card-panel primary-action-card" aria-label="Hành động học tập chính">
        <div className="primary-action-content">
          <div className="action-tag">
            <span className="pulse-dot" aria-hidden="true" />
            <span>{hasActiveSession ? "Bài học đang tiếp diễn" : "Mục tiêu hôm nay"}</span>
          </div>

          <h2 className="primary-action-title">
            {hasActiveSession
              ? `Tiếp tục bài học: Từ ${activeSession.currentIndex + 1} / ${activeSession.cardIds.length}`
              : primaryDeck
              ? `Bắt đầu phiên học: ${primaryDeck.title}`
              : "Sẵn sàng học ngoại ngữ"}
          </h2>

          <p className="primary-action-desc">
            {hasActiveSession
              ? "Bạn có thể tiếp tục ngay tại bước đang dang dở mà không bị mất tiến trình."
              : `Mỗi phiên gồm 3 chặng: Ngữ cảnh thực tế → Nhận diện nghĩa → Gọi nhớ chủ động. Thời lượng ước tính: ${ESTIMATED_DURATIONS[sessionLimit]}.`}
          </p>

          <div className="primary-action-controls">
            {hasActiveSession ? (
              <button type="button" className="btn-primary hero-btn" onClick={onResumeSession} autoFocus>
                <Icon name="play" size={20} />
                <span>Tiếp tục học ngay</span>
              </button>
            ) : primaryDeck ? (
              <button
                type="button"
                className="btn-primary hero-btn"
                onClick={() => onStartSession(primaryDeck.id)}
                autoFocus
              >
                <Icon name="play" size={20} />
                <span>Bắt đầu phiên học ({sessionLimit} từ)</span>
              </button>
            ) : null}

            {due > 0 && onNavigateTab && (
              <button type="button" className="btn-secondary" onClick={() => onNavigateTab("review")}>
                <Icon name="calendar" size={16} />
                <span>Ôn tập {due} từ đến hạn</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 2. SHORT DAILY PLAN & ESTIMATED DURATION */}
      <section className="card-panel daily-plan-panel" aria-label="Kế hoạch học tập hàng ngày">
        <div className="card-panel-header">
          <div>
            <h3 className="section-title">Kế hoạch &amp; Thời lượng</h3>
            <p className="section-subtitle">
              Phiên học nhỏ, vừa vặn với nhịp sinh hoạt — không dồn ép, không điểm số ảo
            </p>
          </div>

          {/* Session Limit Selector with aria-pressed */}
          <div className="limit-selector-box">
            <span className="limit-selector-label">Quy mô:</span>
            <div className="limit-selector-group" role="group" aria-label="Chọn số từ mỗi phiên">
              {([3, 6, 10] as SessionLimit[]).map((limit) => (
                <button
                  key={limit}
                  type="button"
                  className="limit-btn"
                  aria-pressed={sessionLimit === limit}
                  onClick={() => onSessionLimitChange(limit)}
                >
                  {limit} từ
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="daily-stats-row">
          <div className="daily-stat-item">
            <span className="daily-stat-label">Thời lượng dự kiến</span>
            <strong className="daily-stat-value text-accent">~{ESTIMATED_DURATIONS[sessionLimit]}</strong>
          </div>

          <div className="daily-stat-item">
            <span className="daily-stat-label">Từ cần ôn hôm nay</span>
            <strong className="daily-stat-value">{due > 0 ? `${due} từ` : "Đã hoàn thành"}</strong>
          </div>

          <div className="daily-stat-item">
            <span className="daily-stat-label">Đã bắt đầu học</span>
            <strong className="daily-stat-value">
              {cards ? `${learnedTotal} / ${cardTotal} thẻ` : "SM-2 Spaced Repetition"}
            </strong>
          </div>
        </div>
      </section>

      {/* 3. LEARNING PATH / DECK SELECTION */}
      <section aria-label="Các bộ từ trong lộ trình">
        <div className="card-panel-header section-head">
          <div>
            <h3 className="section-title">Lộ trình bộ từ</h3>
            <p className="section-subtitle">Chọn chủ đề, cấp độ hoặc chứng chỉ bạn muốn học</p>
          </div>

          <div className="filter-row">
            {certificates.length > 0 && (
              <select
                className="filter-select"
                value={certificateFilter}
                onChange={(e) => setCertificateFilter(e.target.value)}
                aria-label="Lọc theo chứng chỉ"
              >
                <option value="all">Mọi chứng chỉ</option>
                {certificates.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            )}
            {kinds.length > 1 && (
              <select
                className="filter-select"
                value={kindFilter}
                onChange={(e) => setKindFilter(e.target.value)}
                aria-label="Lọc theo loại nội dung"
              >
                <option value="all">Từ vựng &amp; ngữ pháp</option>
                {kinds.map((k) => (
                  <option key={k} value={k}>
                    {KIND_LABELS[k]}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {filteredDecks.length === 0 ? (
          <div className="empty-box">
            <Icon name="layers" size={32} />
            <p>
              {languageDecks.length === 0
                ? "Chưa có bộ nội dung cho ngôn ngữ này. Hãy chọn ngôn ngữ khác hoặc nhập nội dung ở tab “Nội dung”."
                : "Không có bộ nào khớp bộ lọc."}
            </p>
            {languageDecks.length === 0 && onNavigateTab && (
              <button type="button" className="btn-secondary compact" onClick={() => onNavigateTab("content")}>
                <Icon name="upload" size={14} />
                <span>Nhập nội dung</span>
              </button>
            )}
          </div>
        ) : (
          <div className="deck-grid">
            {filteredDecks.map((deck) => {
              const isRecommended = deck.id === primaryDeck?.id;
              const progress = progressByDeck.get(deck.id);
              const percent = progress && progress.total > 0 ? Math.round((progress.learned / progress.total) * 100) : 0;
              return (
                <article
                  key={deck.id}
                  className={`deck-card lang-${deck.language} ${isRecommended ? "recommended-deck" : ""}`}
                >
                  <div>
                    <div className="deck-meta">
                      <span className="deck-lang-tag">{deck.language}</span>
                      {deck.certificate && <span className="deck-cert-tag">{deck.certificate}</span>}
                      {deck.level && <span className="deck-level-tag">{deck.level}</span>}
                      {deck.kind === "grammar" && <span className="deck-kind-tag">Ngữ pháp</span>}
                      {deck.kind === "mixed" && <span className="deck-kind-tag">Từ + Ngữ pháp</span>}
                      {isRecommended && <span className="recommended-badge">Khuyên học</span>}
                    </div>
                    <h4 className="deck-title">{deck.title}</h4>
                    <p className="deck-description">{deck.description}</p>
                    {deck.topic && <p className="deck-topic">Chủ đề: {deck.topic}</p>}
                  </div>

                  <div>
                    {progress && (
                      <div className="deck-progress" aria-label={`Đã học ${progress.learned} trên ${progress.total} thẻ`}>
                        <div className="deck-progress-track">
                          <div className="deck-progress-fill" style={{ width: `${percent}%` }} />
                        </div>
                        <span className="deck-progress-text">
                          {progress.learned}/{progress.total} thẻ · {progress.fresh} mới
                        </span>
                      </div>
                    )}
                    <div className="deck-footer">
                      <span className="deck-plan-note">
                        {deck.cardCount} thẻ · mỗi phiên {Math.min(deck.cardCount, sessionLimit)}
                      </span>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => onStartSession(deck.id)}
                        aria-label={`Bắt đầu học bộ ${deck.title}`}
                      >
                        <Icon name="play" size={14} />
                        <span>Học bộ này</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

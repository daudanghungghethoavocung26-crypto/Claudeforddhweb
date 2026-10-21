import { useMemo, type FC } from "react";
import type { Card, Language, SrsItem } from "../domain/model.ts";
import { localDateString } from "../domain/dates.ts";
import { Icon } from "./Icon.tsx";
import { playPronunciation } from "./speech.ts";

interface ReviewViewProps {
  cards: Card[];
  srsItems: SrsItem[];
  selectedLanguage: Language;
  onStartReviewSession: (cardIds: string[]) => void;
}

export const ReviewView: FC<ReviewViewProps> = ({
  cards,
  srsItems,
  selectedLanguage,
  onStartReviewSession,
}) => {
  const todayStr = localDateString();

  const langCards = useMemo(
    () => cards.filter((c) => c.language === selectedLanguage),
    [cards, selectedLanguage]
  );

  const cardMap = useMemo(() => {
    const map = new Map<string, Card>();
    for (const c of langCards) map.set(c.id, c);
    return map;
  }, [langCards]);

  // Quá hạn lâu nhất xếp trước.
  const dueItems = useMemo(() => {
    return srsItems
      .filter((item) => {
        const card = cardMap.get(item.cardId);
        if (!card) return false;
        return item.lastReviewedAt !== null && item.nextReviewDate <= todayStr;
      })
      .sort((a, b) => a.nextReviewDate.localeCompare(b.nextReviewDate));
  }, [srsItems, cardMap, todayStr]);

  const upcomingItems = useMemo(() => {
    return srsItems.filter((item) => {
      const card = cardMap.get(item.cardId);
      if (!card) return false;
      return item.lastReviewedAt !== null && item.nextReviewDate > todayStr;
    });
  }, [srsItems, cardMap, todayStr]);

  return (
    <div className="review-view">
      {/* 1. Review Header Card */}
      <section className="card-panel">
        <div className="card-panel-header">
          <div>
            <h2 className="section-title">Ôn tập đúng lịch (Spaced Repetition)</h2>
            <p className="section-subtitle">
              Khoa học ghi nhớ chỉ phát huy hiệu quả khi bạn ôn đúng thời điểm não bộ chuẩn bị quên
            </p>
          </div>

          <span className="badge-srs learned" style={{ fontSize: "0.85rem", padding: "6px 12px" }}>
            {dueItems.length} từ đến hạn hôm nay
          </span>
        </div>

        {dueItems.length > 0 ? (
          <div style={{ marginTop: "20px" }}>
            <div className="alert-box success">
              <Icon name="calendar" size={18} />
              <span>
                Bạn có <strong>{dueItems.length} từ vựng</strong> đã đến chu kỳ lặp lại theo thuật toán SM-2. Mỗi phiên ôn tối đa 10 từ và bắt đầu bằng gọi nhớ, không hiện đáp án trước.
              </span>
            </div>

            <div style={{ marginTop: "16px" }}>
              <button
                type="button"
                className="btn-primary hero-btn"
                onClick={() => onStartReviewSession(dueItems.map((i) => i.cardId))}
                autoFocus
              >
                <Icon name="play" size={20} />
                <span>Bắt đầu ôn tập {Math.min(dueItems.length, 10)} từ ngay</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="empty-box" style={{ padding: "32px 16px" }}>
            <div style={{ width: "48px", height: "48px", borderRadius: "50%", background: "var(--accent-green-bg)", color: "var(--accent-green)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 12px" }}>
              <Icon name="check" size={24} />
            </div>
            <h3 style={{ fontSize: "1.1rem", fontWeight: 700, marginBottom: "6px" }}>
              Tuyệt vời! Không có từ nào bị quá hạn hôm nay
            </h3>
            <p style={{ color: "var(--text-secondary)", maxWidth: "480px", margin: "0 auto" }}>
              Bạn đã hoàn thành các lượt ôn tập hiện tại. Bạn có thể sang trang <strong>Hôm nay</strong> để nạp thêm từ mới.
            </p>
          </div>
        )}
      </section>

      {/* 2. Review Queue Preview */}
      {dueItems.length > 0 && (
        <section className="card-panel">
          <h3 className="section-title" style={{ fontSize: "1.05rem", marginBottom: "12px" }}>
            Danh sách từ đến hạn hôm nay:
          </h3>
          <div className="word-recap-list">
            {dueItems.map((item) => {
              const card = cardMap.get(item.cardId);
              if (!card) return null;
              return (
                <div key={item.cardId} className="word-recap-item">
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <button
                      type="button"
                      className="btn-speaker"
                      onClick={() => playPronunciation(card.term, card.language)}
                      title="Nghe phát âm"
                      aria-label={`Nghe phát âm ${card.term}`}
                    >
                      <Icon name="volume" size={14} />
                    </button>
                    <div>
                      <strong style={{ color: "var(--text-primary)" }}>{card.term}</strong>{" "}
                      <span style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>
                        {card.phonetic}
                      </span>
                    </div>
                  </div>
                  <div style={{ color: "var(--accent-green)", fontSize: "0.9rem" }}>
                    {card.meaning}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 3. Upcoming Scheduled Items */}
      <section className="card-panel">
        <h3 className="section-title" style={{ fontSize: "1.05rem", marginBottom: "6px" }}>
          Lịch ôn tập sắp tới ({upcomingItems.length} từ)
        </h3>
        <p className="section-subtitle" style={{ marginBottom: "16px" }}>
          Các từ đã nạp và ngày hẹn lặp lại tiếp theo
        </p>

        {upcomingItems.length === 0 ? (
          <p style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>
            Chưa có từ nào được lên lịch cho những ngày tiếp theo.
          </p>
        ) : (
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
            {upcomingItems.map((item) => {
              const card = cardMap.get(item.cardId);
              if (!card) return null;
              return (
                <div
                  key={item.cardId}
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    border: "1px solid var(--border-subtle)",
                    borderRadius: "8px",
                    padding: "8px 12px",
                    fontSize: "0.85rem",
                  }}
                >
                  <strong style={{ color: "var(--text-primary)" }}>{card.term}</strong>
                  <div style={{ color: "var(--text-muted)", fontSize: "0.75rem", marginTop: "2px" }}>
                    Hẹn ôn: {item.nextReviewDate} ({item.repetitions} lần)
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

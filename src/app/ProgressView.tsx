import { useMemo, type FC } from "react";
import type { Card, ReviewReceipt, SrsItem } from "../domain/model.ts";
import { calculateRetentionEstimate } from "../domain/scheduler.ts";
import { Icon } from "./Icon.tsx";

interface ProgressViewProps {
  cards: Card[];
  srsItems: SrsItem[];
  receipts: ReviewReceipt[];
}

export const ProgressView: FC<ProgressViewProps> = ({
  cards,
  srsItems,
  receipts,
}) => {
  const learnedItems = useMemo(
    () => srsItems.filter((i) => i.lastReviewedAt !== null),
    [srsItems]
  );

  const retentionEstimate = useMemo(
    () => calculateRetentionEstimate(srsItems, receipts),
    [srsItems, receipts]
  );

  const outcomeCounts = useMemo(() => {
    const counts = { correct: 0, hard: 0, again: 0 };
    for (const r of receipts) counts[r.outcome] += 1;
    return counts;
  }, [receipts]);

  // "Nhớ vững": đã lặp lại với khoảng cách từ 21 ngày trở lên.
  const masteredCount = useMemo(() => learnedItems.filter((i) => i.intervalDays >= 21).length, [learnedItems]);

  const upcomingReviews = useMemo(() => {
    const map = new Map<string, SrsItem[]>();
    for (const item of learnedItems) {
      const date = item.nextReviewDate;
      const list = map.get(date) ?? [];
      list.push(item);
      map.set(date, list);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [learnedItems]);

  const cardsMap = useMemo(() => {
    const map = new Map<string, Card>();
    for (const card of cards) {
      map.set(card.id, card);
    }
    return map;
  }, [cards]);

  return (
    <div className="progress-view">
      <div className="card-panel">
        <h2 className="section-title">Tiến độ &amp; Lịch ôn tập</h2>
        <p className="section-subtitle">
          Thống kê từ dữ liệu thực học trên thiết bị này, không tạo số liệu giả lập
        </p>

        {/* Real Stats Grid */}
        <div className="completion-stats-row" style={{ marginTop: "24px" }}>
          <div className="completion-stat-card">
            <div className="completion-stat-val">{learnedItems.length} / {cards.length}</div>
            <div className="completion-stat-label">Từ đã bắt đầu ôn</div>
          </div>

          <div className="completion-stat-card">
            <div className="completion-stat-val">{masteredCount}</div>
            <div className="completion-stat-label">Từ nhớ vững (hẹn ≥ 21 ngày)</div>
          </div>

          <div className="completion-stat-card">
            <div className="completion-stat-val">
              {retentionEstimate !== null ? `${retentionEstimate}%` : "Chưa có dữ liệu"}
            </div>
            <div className="completion-stat-label">Chỉ số ôn tập ước tính</div>
          </div>
        </div>

        {receipts.length > 0 && (
          <p className="outcome-summary">
            Qua {receipts.length} lần đánh giá:{" "}
            <span className="outcome-chip outcome-correct">{outcomeCounts.correct} nhớ ngay</span>{" "}
            <span className="outcome-chip outcome-hard">{outcomeCounts.hard} còn khó</span>{" "}
            <span className="outcome-chip outcome-again">{outcomeCounts.again} cần học lại</span>
          </p>
        )}

        <p style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginTop: "8px" }}>
          * Chú thích: Chỉ số ôn tập ước tính tính từ kết quả thật của từng thẻ (nhớ ngay = 1, còn khó = 0,5,
          cần học lại = 0), không phải phép đo trực tiếp xác suất nhớ trong não bộ.
        </p>
      </div>

      {/* Upcoming Schedule */}
      <div className="card-panel">
        <h3 className="section-title" style={{ fontSize: "1.1rem" }}>
          Lịch ôn tập theo ngày
        </h3>
        <p className="section-subtitle">
          Các từ vựng được xếp lịch theo thuật toán SM-2 dựa trên chất lượng các lần phản hồi
        </p>

        {upcomingReviews.length === 0 ? (
          <div className="empty-box">
            <Icon name="clock" size={32} />
            <p style={{ marginTop: "12px" }}>
              Bạn chưa có từ nào được xếp lịch ôn. Hãy hoàn thành ít nhất một phiên học!
            </p>
          </div>
        ) : (
          <div style={{ marginTop: "16px", display: "flex", flexDirection: "column", gap: "16px" }}>
            {upcomingReviews.map(([date, items]) => (
              <div
                key={date}
                style={{
                  backgroundColor: "var(--bg-surface)",
                  borderRadius: "var(--radius-md)",
                  padding: "16px",
                  border: "1px solid var(--border-subtle)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                  <span style={{ fontWeight: 700, color: "var(--accent-green)" }}>
                    Ngày: {date}
                  </span>
                  <span className="badge-srs learned">
                    {items.length} từ cần ôn
                  </span>
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                  {items.map((item) => {
                    const card = cardsMap.get(item.cardId);
                    if (!card) return null;
                    return (
                      <span
                        key={item.cardId}
                        style={{
                          backgroundColor: "var(--bg-card)",
                          padding: "4px 10px",
                          borderRadius: "6px",
                          fontSize: "0.85rem",
                          border: "1px solid var(--border-subtle)",
                        }}
                      >
                        <strong>{card.term}</strong> ({card.meaning})
                      </span>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

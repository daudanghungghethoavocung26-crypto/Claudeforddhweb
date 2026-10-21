import { useState, useMemo, type FC } from "react";
import type { Card, Deck, Language, SrsItem } from "../domain/model.ts";
import { KIND_LABELS } from "../content/taxonomy.ts";
import { Icon } from "./Icon.tsx";
import { playPronunciation } from "./speech.ts";

interface LibraryViewProps {
  cards: Card[];
  decks: Deck[];
  srsItems: SrsItem[];
  selectedLanguage: Language;
}

export const LibraryView: FC<LibraryViewProps> = ({
  cards,
  decks,
  srsItems,
  selectedLanguage,
}) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedDeckId, setSelectedDeckId] = useState<string>("all");
  const [certificate, setCertificate] = useState<string>("all");
  const [kind, setKind] = useState<string>("all");

  const filteredDecks = useMemo(
    () => decks.filter((d) => d.language === selectedLanguage),
    [decks, selectedLanguage]
  );

  const deckById = useMemo(() => new Map(decks.map((d) => [d.id, d])), [decks]);
  const certificates = useMemo(
    () => Array.from(new Set(filteredDecks.map((d) => d.certificate).filter((c): c is string => !!c))),
    [filteredDecks]
  );
  const visibleDecks = filteredDecks.filter((d) => certificate === "all" || d.certificate === certificate);

  const filteredCards = useMemo(() => {
    return cards.filter((card) => {
      if (card.language !== selectedLanguage) return false;
      if (selectedDeckId !== "all" && card.deckId !== selectedDeckId) return false;
      if (kind !== "all" && (card.kind ?? "vocab") !== kind) return false;
      if (certificate !== "all" && deckById.get(card.deckId)?.certificate !== certificate) return false;
      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase();
        return (
          card.term.toLowerCase().includes(query) ||
          card.meaning.toLowerCase().includes(query) ||
          card.exampleSentence.toLowerCase().includes(query)
        );
      }
      return true;
    });
  }, [cards, selectedLanguage, selectedDeckId, searchTerm, kind, certificate, deckById]);

  const srsMap = useMemo(() => {
    const map = new Map<string, SrsItem>();
    for (const item of srsItems) {
      map.set(item.cardId, item);
    }
    return map;
  }, [srsItems]);

  return (
    <div className="library-view">
      <div className="card-panel">
        <h2 className="section-title">Lộ trình &amp; Kho từ vựng</h2>
        <p className="section-subtitle">
          Tìm kiếm từ ngữ, phát âm bản địa, ví dụ thực tế và lịch ôn tập SRS
        </p>

        <div className="library-search-bar" style={{ marginTop: "16px" }}>
          <div style={{ position: "relative", flex: 1 }}>
            <input
              type="text"
              className="search-input"
              placeholder="Tìm theo từ, nghĩa hoặc câu ví dụ..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              aria-label="Tìm kiếm từ vựng"
            />
          </div>

          {certificates.length > 0 && (
            <select
              className="search-input filter-select"
              value={certificate}
              onChange={(e) => {
                setCertificate(e.target.value);
                setSelectedDeckId("all");
              }}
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

          <select
            className="search-input filter-select"
            value={kind}
            onChange={(e) => setKind(e.target.value)}
            aria-label="Lọc theo loại nội dung"
          >
            <option value="all">Từ vựng &amp; ngữ pháp</option>
            <option value="vocab">{KIND_LABELS.vocab}</option>
            <option value="grammar">{KIND_LABELS.grammar}</option>
          </select>

          <select
            className="search-input filter-select"
            value={selectedDeckId}
            onChange={(e) => setSelectedDeckId(e.target.value)}
            aria-label="Lọc theo bộ từ"
          >
            <option value="all">Tất cả bộ ({visibleDecks.length})</option>
            {visibleDecks.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title}
                {d.level ? ` · ${d.level}` : ""}
              </option>
            ))}
          </select>
        </div>

        {filteredCards.length === 0 ? (
          <div className="empty-box">
            <Icon name="search" size={32} />
            <p style={{ marginTop: "12px" }}>Không tìm thấy thẻ nào khớp với bộ lọc.</p>
          </div>
        ) : (
          <>
            {/* Desktop Table View */}
            <div className="library-desktop-table" style={{ overflowX: "auto" }}>
              <table className="library-table">
                <thead>
                  <tr>
                    <th>Từ vựng &amp; Phát âm</th>
                    <th>Nghĩa tiếng Việt</th>
                    <th>Ví dụ ngữ cảnh</th>
                    <th>Trạng thái SRS</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCards.map((card) => {
                    const srs = srsMap.get(card.id);
                    const isLearned = srs && srs.lastReviewedAt !== null;
                    return (
                      <tr key={card.id}>
                        <td>
                          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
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
                              <strong className="lib-term">
                                {card.term}
                                {card.kind === "grammar" && <span className="kind-tag">Ngữ pháp</span>}
                              </strong>
                              <div style={{ color: "var(--accent-green)", fontFamily: "monospace", fontSize: "0.85rem" }}>
                                {card.phonetic || "—"}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="lib-meaning">
                          {card.meaning}
                          {card.note && <div className="lib-note">{card.note}</div>}
                        </td>
                        <td style={{ maxWidth: "340px", fontSize: "0.85rem", color: "var(--text-secondary)" }}>
                          <div>“{card.exampleSentence}”</div>
                          <div style={{ color: "var(--text-muted)", fontSize: "0.8rem", marginTop: "2px" }}>
                            {card.exampleTranslation}
                          </div>
                        </td>
                        <td>
                          {isLearned ? (
                            <span className="badge-srs learned">
                              Đã ôn {srs.repetitions} lần (hẹn {srs.nextReviewDate})
                            </span>
                          ) : (
                            <span className="badge-srs">Chưa học</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List View */}
            <div className="library-mobile-cards">
              {filteredCards.map((card) => {
                const srs = srsMap.get(card.id);
                const isLearned = srs && srs.lastReviewedAt !== null;
                return (
                  <article key={card.id} className="mobile-word-card">
                    <div className="mobile-word-header">
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <button
                          type="button"
                          className="btn-speaker"
                          onClick={() => playPronunciation(card.term, card.language)}
                          title="Nghe phát âm"
                          aria-label={`Nghe phát âm ${card.term}`}
                        >
                          <Icon name="volume" size={16} />
                        </button>
                        <div>
                          <h4 style={{ fontSize: "1.1rem", fontWeight: 700, color: "var(--text-primary)" }}>
                            {card.term}
                          </h4>
                          <span style={{ color: "var(--accent-green)", fontFamily: "monospace", fontSize: "0.85rem" }}>
                            {card.phonetic}
                          </span>
                        </div>
                      </div>

                      {isLearned ? (
                        <span className="badge-srs learned">Hẹn {srs.nextReviewDate}</span>
                      ) : (
                        <span className="badge-srs">Chưa học</span>
                      )}
                    </div>

                    <div className="lib-meaning mobile">
                      {card.meaning}
                      {card.note && <div className="lib-note">{card.note}</div>}
                    </div>

                    <div className="study-context-box" style={{ margin: "8px 0 0 0", padding: "10px" }}>
                      <p className="context-sentence" style={{ fontSize: "0.9rem" }}>
                        “{card.exampleSentence}”
                      </p>
                      <p className="context-translation" style={{ fontSize: "0.8rem" }}>
                        {card.exampleTranslation}
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

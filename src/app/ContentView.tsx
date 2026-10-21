import { useMemo, useRef, useState, type ChangeEvent, type FC } from "react";
import { LANGUAGE_LABELS, type Card, type Deck, type Language } from "../domain/model.ts";
import { localDateString } from "../domain/dates.ts";
import {
  MAX_IMPORT_BYTES,
  buildImportPlan,
  exportCardsToCsv,
  parseContentText,
  type ImportDefaults,
  type ImportPlan,
} from "../content/importer.ts";
import { blankCsv, sampleCsv, sampleJson } from "../content/templates.ts";
import { CERTIFICATES, KIND_LABELS, TOPIC_SUGGESTIONS, allCertificates, levelSuggestions } from "../content/taxonomy.ts";
import { exportBackup } from "../storage/backup.ts";
import { repository } from "../storage/repository.ts";
import { downloadTextFile } from "./download.ts";
import { Icon } from "./Icon.tsx";

interface ContentViewProps {
  decks: Deck[];
  cards: Card[];
  selectedLanguage: Language;
  onDataChanged: () => void;
}

type Message = { type: "success" | "error" | "info"; text: string } | null;

const ISSUE_DISPLAY_LIMIT = 40;

export const ContentView: FC<ContentViewProps> = ({ decks, cards, selectedLanguage, onDataChanged }) => {
  const [rawText, setRawText] = useState("");
  const [fileName, setFileName] = useState("");
  const [defaults, setDefaults] = useState<ImportDefaults>({});
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const [message, setMessage] = useState<Message>(null);
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const importedDecks = useMemo(() => decks.filter((d) => d.source === "import"), [decks]);
  const languageDecks = useMemo(() => decks.filter((d) => d.language === selectedLanguage), [decks, selectedLanguage]);

  const setDefault = <K extends keyof ImportDefaults>(key: K, value: ImportDefaults[K] | "") => {
    setDefaults((prev) => {
      const next = { ...prev };
      if (value === "" || value === undefined) delete next[key];
      else next[key] = value as ImportDefaults[K];
      return next;
    });
    setPlan(null);
  };

  const preview = (text: string, name: string, current: ImportDefaults = defaults) => {
    setRawText(text);
    setFileName(name);
    setMessage(null);
    const parse = parseContentText(text);
    if (parse.fatal) {
      setPlan(null);
      setMessage({ type: "error", text: parse.fatal });
      return;
    }
    setPlan(buildImportPlan(parse, { cards, decks }, current));
  };

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      setPlan(null);
      setMessage({ type: "error", text: "Tệp lớn hơn 5 MB. Hãy tách thành nhiều tệp nhỏ hơn." });
      return;
    }
    preview(await file.text(), file.name);
  };

  const refreshPreview = () => {
    if (rawText.trim()) preview(rawText, fileName || "Nội dung dán");
  };

  const loadSample = () => preview(sampleCsv(), "tep-mau-noi-dung.csv");

  const handleConfirm = async () => {
    if (!plan || plan.cards.length === 0) return;
    try {
      setBusy(true);
      const result = await repository.applyImport(plan.decks, plan.cards);
      setMessage({
        type: "success",
        text: `Đã nhập xong: thêm ${result.addedCards} thẻ mới, cập nhật ${result.updatedCards} thẻ. Lịch ôn và tiến độ của các thẻ đã học được giữ nguyên.`,
      });
      setPlan(null);
      setRawText("");
      setFileName("");
      onDataChanged();
    } catch (err) {
      setMessage({ type: "error", text: `Không nhập được: ${err instanceof Error ? err.message : String(err)}` });
    } finally {
      setBusy(false);
    }
  };

  const handleExport = (deckList: Deck[], label: string) => {
    const ids = new Set(deckList.map((d) => d.id));
    const rows = cards.filter((c) => ids.has(c.deckId));
    downloadTextFile(`mr-dau-${label}-${localDateString()}.csv`, exportCardsToCsv(deckList, rows), "text/csv;charset=utf-8");
  };

  const handleRemoveDeck = async (deck: Deck) => {
    if (
      !window.confirm(
        `Xóa bộ “${deck.title}” (${deck.cardCount} thẻ)? Lịch ôn và lịch sử của các thẻ này cũng bị xóa. Ứng dụng sẽ tải trước một bản sao lưu để bạn có thể khôi phục.`
      )
    ) {
      return;
    }
    try {
      setBusy(true);
      downloadTextFile(
        `mr-dau-sao-luu-truoc-khi-xoa-${localDateString()}.json`,
        await exportBackup(repository),
        "application/json"
      );
      await repository.removeImportedDeck(deck.id);
      setMessage({ type: "success", text: `Đã xóa bộ “${deck.title}”.` });
      onDataChanged();
    } catch (err) {
      setMessage({ type: "error", text: `Không xóa được: ${err instanceof Error ? err.message : String(err)}` });
    } finally {
      setBusy(false);
    }
  };

  const issues = plan?.issues ?? [];
  const errors = issues.filter((i) => i.level === "error");
  const warnings = issues.filter((i) => i.level === "warning");
  const shownIssues = [...errors, ...warnings].slice(0, ISSUE_DISPLAY_LIMIT);

  return (
    <div className="content-view">
      <section className="card-panel">
        <h2 className="section-title">Nhập nội dung: từ vựng &amp; ngữ pháp</h2>
        <p className="section-subtitle">
          Soạn bộ thẻ trong Excel hoặc Google Sheets (lưu dạng CSV UTF-8) hoặc dùng gói JSON, rồi nhập vào đây. Có thể
          phân loại theo ngôn ngữ, chủ đề, cấp độ và chứng chỉ ôn thi. Mọi thứ xử lý ngay trên thiết bị của bạn.
        </p>

        <ol className="import-steps">
          <li>
            <strong>1. Lấy tệp mẫu</strong>
            <div className="button-row">
              <button type="button" className="btn-secondary compact" onClick={() => downloadTextFile("mau-trong.csv", blankCsv(), "text/csv;charset=utf-8")}>
                <Icon name="download" size={14} />
                <span>CSV trống</span>
              </button>
              <button type="button" className="btn-secondary compact" onClick={() => downloadTextFile("mau-day-du.csv", sampleCsv(), "text/csv;charset=utf-8")}>
                <Icon name="download" size={14} />
                <span>CSV mẫu 4 ngôn ngữ</span>
              </button>
              <button type="button" className="btn-secondary compact" onClick={() => downloadTextFile("mau-goi.json", sampleJson(), "application/json")}>
                <Icon name="download" size={14} />
                <span>Gói JSON mẫu</span>
              </button>
              <button type="button" className="btn-ghost compact" onClick={loadSample}>
                <Icon name="sparkles" size={14} />
                <span>Xem thử bằng dữ liệu mẫu</span>
              </button>
            </div>
          </li>

          <li>
            <strong>2. Giá trị mặc định (tùy chọn)</strong>
            <p className="field-help">Áp dụng cho các dòng trong tệp bỏ trống cột tương ứng.</p>
            <div className="defaults-grid">
              <label className="field">
                <span>Ngôn ngữ</span>
                <select value={defaults.language ?? ""} onChange={(e) => setDefault("language", e.target.value as Language)}>
                  <option value="">Theo cột language</option>
                  {(Object.keys(LANGUAGE_LABELS) as Language[]).map((l) => (
                    <option key={l} value={l}>
                      {LANGUAGE_LABELS[l]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Loại</span>
                <select value={defaults.kind ?? ""} onChange={(e) => setDefault("kind", e.target.value as "vocab" | "grammar")}>
                  <option value="">Từ vựng (mặc định)</option>
                  <option value="vocab">{KIND_LABELS.vocab}</option>
                  <option value="grammar">{KIND_LABELS.grammar}</option>
                </select>
              </label>
              <label className="field">
                <span>Tên bộ</span>
                <input type="text" value={defaults.deck ?? ""} placeholder="VD: IELTS Reading tuần 1" onChange={(e) => setDefault("deck", e.target.value)} />
              </label>
              <label className="field">
                <span>Chứng chỉ</span>
                <input type="text" list="cert-list" value={defaults.certificate ?? ""} placeholder="VD: JLPT" onChange={(e) => setDefault("certificate", e.target.value)} />
              </label>
              <label className="field">
                <span>Cấp độ</span>
                <input type="text" list="level-list" value={defaults.level ?? ""} placeholder="VD: N4" onChange={(e) => setDefault("level", e.target.value)} />
              </label>
              <label className="field">
                <span>Chủ đề</span>
                <input type="text" list="topic-list" value={defaults.topic ?? ""} placeholder="VD: Du lịch" onChange={(e) => setDefault("topic", e.target.value)} />
              </label>
            </div>
            <datalist id="cert-list">
              {allCertificates().map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
            <datalist id="level-list">
              {levelSuggestions(defaults.certificate ?? "").map((l) => (
                <option key={l} value={l} />
              ))}
            </datalist>
            <datalist id="topic-list">
              {TOPIC_SUGGESTIONS.map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
            {defaults.language && (
              <p className="field-help">Gợi ý chứng chỉ cho {LANGUAGE_LABELS[defaults.language]}: {CERTIFICATES[defaults.language].join(", ")}.</p>
            )}
          </li>

          <li>
            <strong>3. Chọn tệp hoặc dán nội dung</strong>
            <div className="button-row">
              <input ref={fileInputRef} type="file" accept=".csv,.tsv,.txt,.json,text/csv,application/json" onChange={handleFile} hidden />
              <button type="button" className="btn-primary compact" onClick={() => fileInputRef.current?.click()} disabled={busy}>
                <Icon name="upload" size={14} />
                <span>Chọn tệp CSV / JSON</span>
              </button>
              {fileName && <span className="file-name">{fileName}</span>}
            </div>
            <textarea
              className="paste-area"
              rows={5}
              placeholder={"Hoặc dán nội dung CSV tại đây (dòng đầu là tiêu đề cột)…"}
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value);
                setPlan(null);
              }}
              aria-label="Dán nội dung CSV hoặc JSON"
            />
            <div className="button-row">
              <button type="button" className="btn-secondary compact" onClick={refreshPreview} disabled={!rawText.trim() || busy}>
                <Icon name="search" size={14} />
                <span>Kiểm tra &amp; xem trước</span>
              </button>
            </div>
          </li>
        </ol>

        {message && (
          <div className={`alert-box ${message.type}`} role={message.type === "error" ? "alert" : "status"}>
            <Icon name={message.type === "success" ? "check" : message.type === "error" ? "x" : "sparkles"} size={18} />
            <span>{message.text}</span>
          </div>
        )}
      </section>

      {plan && (
        <section className="card-panel" aria-label="Xem trước nội dung sẽ nhập">
          <h3 className="section-title">Xem trước</h3>

          <div className="completion-stats-row">
            <div className="completion-stat-card">
              <div className="completion-stat-val">{plan.totals.newCards}</div>
              <div className="completion-stat-label">Thẻ mới</div>
            </div>
            <div className="completion-stat-card">
              <div className="completion-stat-val">{plan.totals.updatedCards}</div>
              <div className="completion-stat-label">Cập nhật thẻ đã có</div>
            </div>
            <div className="completion-stat-card">
              <div className="completion-stat-val">{plan.totals.errorRows}</div>
              <div className="completion-stat-label">Dòng lỗi (bị bỏ qua)</div>
            </div>
          </div>

          <div className="deck-preview-list">
            {plan.decks.map((deck) => {
              const summary = plan.summaries.find((s) => s.deckId === deck.id);
              return (
                <div key={deck.id} className="deck-preview-item">
                  <div className="deck-meta">
                    <span className="deck-lang-tag">{deck.language}</span>
                    {deck.certificate && <span className="deck-cert-tag">{deck.certificate}</span>}
                    {deck.level && <span className="deck-level-tag">{deck.level}</span>}
                    {deck.kind && <span className="deck-kind-tag">{KIND_LABELS[deck.kind]}</span>}
                  </div>
                  <strong>{deck.title}</strong>
                  <span className="deck-plan-note">
                    {summary?.newCards ?? 0} mới · {summary?.updatedCards ?? 0} cập nhật · {summary?.unchangedCards ?? 0} không đổi · tổng {deck.cardCount} thẻ
                  </span>
                </div>
              );
            })}
          </div>

          {shownIssues.length > 0 && (
            <div className="issue-list" role="list" aria-label="Lỗi và cảnh báo">
              {shownIssues.map((issue, i) => (
                <div key={`${issue.row}-${i}`} role="listitem" className={`issue-item ${issue.level}`}>
                  <span className="issue-badge">{issue.level === "error" ? "Lỗi" : "Lưu ý"}</span>
                  <span>
                    {plan.parse.unit} {issue.row}: {issue.message}
                  </span>
                </div>
              ))}
              {errors.length + warnings.length > shownIssues.length && (
                <p className="field-help">…và {errors.length + warnings.length - shownIssues.length} mục khác.</p>
              )}
            </div>
          )}

          <div className="button-row">
            <button type="button" className="btn-primary" onClick={handleConfirm} disabled={busy || plan.cards.length === 0}>
              <Icon name="check" size={16} />
              <span>
                {plan.cards.length === 0
                  ? "Không có gì để nhập"
                  : `Nhập ${plan.cards.length} thẻ vào kho`}
              </span>
            </button>
            <button type="button" className="btn-ghost" onClick={() => setPlan(null)}>
              Hủy
            </button>
          </div>
          <p className="field-help">
            Dòng lỗi sẽ bị bỏ qua, các dòng hợp lệ vẫn được nhập. Nhập lại cùng một tệp chỉ cập nhật, không tạo thẻ trùng.
          </p>
        </section>
      )}

      <section className="card-panel">
        <div className="card-panel-header">
          <div>
            <h3 className="section-title">Bộ bạn đã nhập</h3>
            <p className="section-subtitle">Xuất ra CSV để chỉnh trong Excel rồi nhập lại, hoặc xóa bộ không cần nữa.</p>
          </div>
          <button
            type="button"
            className="btn-secondary compact"
            onClick={() => handleExport(languageDecks, selectedLanguage)}
            disabled={languageDecks.length === 0}
          >
            <Icon name="download" size={14} />
            <span>Xuất tất cả bộ {LANGUAGE_LABELS[selectedLanguage]} (CSV)</span>
          </button>
        </div>

        {importedDecks.length === 0 ? (
          <div className="empty-box">
            <Icon name="file" size={32} />
            <p>Chưa có bộ nào được nhập. Hãy thử “Xem thử bằng dữ liệu mẫu” ở trên.</p>
          </div>
        ) : (
          <div className="deck-preview-list">
            {importedDecks.map((deck) => (
              <div key={deck.id} className="deck-preview-item">
                <div className="deck-meta">
                  <span className="deck-lang-tag">{deck.language}</span>
                  {deck.certificate && <span className="deck-cert-tag">{deck.certificate}</span>}
                  {deck.level && <span className="deck-level-tag">{deck.level}</span>}
                  {deck.kind && <span className="deck-kind-tag">{KIND_LABELS[deck.kind]}</span>}
                </div>
                <strong>{deck.title}</strong>
                <span className="deck-plan-note">{deck.cardCount} thẻ</span>
                <div className="button-row">
                  <button type="button" className="btn-ghost compact" onClick={() => handleExport([deck], "bo")}>
                    <Icon name="download" size={14} />
                    <span>Xuất CSV</span>
                  </button>
                  <button type="button" className="btn-ghost compact danger" onClick={() => handleRemoveDeck(deck)} disabled={busy}>
                    <Icon name="trash" size={14} />
                    <span>Xóa bộ</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card-panel format-guide">
        <h3 className="section-title">Cách điền tệp</h3>
        <p className="section-subtitle">
          Dòng đầu là tiêu đề cột. Bắt buộc có <code>term</code> và <code>meaning</code>; các cột khác tùy chọn. Tiêu đề
          tiếng Việt (từ, nghĩa, ví dụ, chủ đề, cấp độ…) cũng được nhận.
        </p>
        <div className="format-table-wrap">
          <table className="library-table">
            <thead>
              <tr>
                <th>Cột</th>
                <th>Ý nghĩa</th>
              </tr>
            </thead>
            <tbody>
              <tr><td><code>language</code></td><td>en, ko, ja, zh (hoặc tiếng Anh, tiếng Hàn…)</td></tr>
              <tr><td><code>kind</code></td><td>vocab (từ vựng) hoặc grammar (ngữ pháp, <code>term</code> là mẫu câu)</td></tr>
              <tr><td><code>deck</code></td><td>Tên bộ; các dòng cùng tên được gom thành một bộ</td></tr>
              <tr><td><code>certificate</code>, <code>level</code>, <code>topic</code></td><td>Chứng chỉ (JLPT, HSK, TOPIK I/II, IELTS, TOEIC…), cấp độ (N4, HSK 3, Band 6.5…), chủ đề</td></tr>
              <tr><td><code>term</code></td><td>Từ hoặc mẫu ngữ pháp. Với ngữ pháp, nên dùng phần xuất hiện nguyên văn trong câu ví dụ</td></tr>
              <tr><td><code>reading</code></td><td>Phiên âm: IPA, pinyin, kana, romaja. Với tiếng Trung/Nhật, người học có thể gõ phiên âm thay chữ gốc</td></tr>
              <tr><td><code>meaning</code></td><td>Nghĩa tiếng Việt (với ngữ pháp: giải thích ngắn)</td></tr>
              <tr><td><code>example</code>, <code>example_translation</code></td><td>Câu ví dụ chứa <code>term</code> (dùng cho bài điền chỗ trống) và bản dịch</td></tr>
              <tr><td><code>note</code></td><td>Ghi chú, cấu trúc, lưu ý</td></tr>
              <tr><td><code>wrong1</code>–<code>wrong3</code></td><td>Đáp án sai hợp lý cho bài trắc nghiệm; thiếu thì ứng dụng tự bù từ thẻ khác cùng ngôn ngữ</td></tr>
              <tr><td><code>alts</code>, <code>tags</code></td><td>Đáp án chấp nhận thêm; nhãn. Nhiều giá trị ngăn cách bằng dấu <code>|</code></td></tr>
            </tbody>
          </table>
        </div>
        <p className="field-help">
          Tệp mẫu chỉ minh họa cách điền; giáo viên hoặc người soạn cần tự rà soát nội dung trước khi dùng để ôn thi thật.
          Mỗi lần nhập tối đa 5.000 dòng hoặc 5 MB.
        </p>
      </section>
    </div>
  );
};

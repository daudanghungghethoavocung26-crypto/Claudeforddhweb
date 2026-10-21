import type { FC } from "react";
import { Icon } from "./Icon.tsx";
import { LANGUAGE_LABELS, type Language } from "../domain/model.ts";

import type { NavTab } from "./routes.ts";

export type { NavTab };

interface AppHeaderProps {
  currentTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  selectedLanguage: Language;
  onLanguageChange: (lang: Language) => void;
  isLanguageLocked: boolean;
  focusMode: boolean;
  dueCount?: number;
}

export const AppHeader: FC<AppHeaderProps> = ({
  currentTab,
  onTabChange,
  selectedLanguage,
  onLanguageChange,
  isLanguageLocked,
  focusMode,
  dueCount = 0,
}) => {
  return (
    <header className={`app-header ${focusMode ? "focus-mode-active" : ""}`} role="banner">
      <div className="header-top">
        <div className="brand" onClick={() => onTabChange("home")} style={{ cursor: "pointer" }}>
          <div className="brand-logo" aria-hidden="true">
            Đ
          </div>
          <div className="brand-text">
            <h1>Mr. Đậu Language</h1>
            <p>Hiểu sâu, nhớ lâu</p>
          </div>
        </div>

        <div className="header-controls">
          <div
            className="lang-select-wrapper"
            title={
              isLanguageLocked
                ? "Ngôn ngữ được khóa để đảm bảo phiên học đồng nhất"
                : "Chọn ngoại ngữ đang học"
            }
          >
            <label htmlFor="header-lang-select">Học:</label>
            <select
              id="header-lang-select"
              className="lang-select"
              value={selectedLanguage}
              onChange={(e) => onLanguageChange(e.target.value as Language)}
              disabled={isLanguageLocked}
              aria-label="Chọn ngôn ngữ"
            >
              {(Object.keys(LANGUAGE_LABELS) as Language[]).map((lang) => (
                <option key={lang} value={lang}>
                  {LANGUAGE_LABELS[lang]}
                </option>
              ))}
            </select>
          </div>

          {/* Secondary Utility: Data & Backup settings kept out of primary flow */}
          <button
            type="button"
            className={`btn-ghost header-utility-btn ${currentTab === "settings" ? "active" : ""}`}
            onClick={() => onTabChange("settings")}
            title="Quản lý Dữ liệu & Sao lưu"
            aria-label="Quản lý dữ liệu và sao lưu"
            aria-current={currentTab === "settings" ? "page" : undefined}
          >
            <Icon name="database" size={16} />
            <span className="utility-label">Dữ liệu</span>
          </button>
        </div>
      </div>

      {/* Main Primary Learning Navigation */}
      <nav className="header-nav" role="navigation" aria-label="Điều hướng học tập chính">
        <button
          type="button"
          className="nav-item"
          aria-current={currentTab === "home" ? "page" : undefined}
          onClick={() => onTabChange("home")}
        >
          <Icon name="play" size={16} />
          <span>Hôm nay</span>
        </button>

        <button
          type="button"
          className="nav-item"
          aria-current={currentTab === "library" ? "page" : undefined}
          onClick={() => onTabChange("library")}
        >
          <Icon name="book" size={16} />
          <span>Lộ trình &amp; Kho từ</span>
        </button>

        <button
          type="button"
          className="nav-item"
          aria-current={currentTab === "content" ? "page" : undefined}
          onClick={() => onTabChange("content")}
        >
          <Icon name="layers" size={16} />
          <span>Nội dung</span>
        </button>

        <button
          type="button"
          className="nav-item"
          aria-current={currentTab === "review" ? "page" : undefined}
          onClick={() => onTabChange("review")}
        >
          <Icon name="calendar" size={16} />
          <span>Ôn tập SRS</span>
          {dueCount > 0 && <span className="nav-badge-pill highlight">{dueCount}</span>}
        </button>

        <button
          type="button"
          className="nav-item"
          aria-current={currentTab === "progress" ? "page" : undefined}
          onClick={() => onTabChange("progress")}
        >
          <Icon name="chart" size={16} />
          <span>Tiến độ</span>
        </button>
      </nav>
    </header>
  );
};

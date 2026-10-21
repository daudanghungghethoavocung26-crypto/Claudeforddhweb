import { useState, useEffect, useCallback, useMemo, useRef, type FC } from "react";
import type { Card, Deck, Language, LearningSessionState, ReviewReceipt, SessionLimit, SrsItem } from "../domain/model.ts";
import { selectSessionCards, startLearningSession } from "../domain/learning.ts";
import { localDateString } from "../domain/dates.ts";
import { repository } from "../storage/repository.ts";
import { AppHeader } from "./AppHeader.tsx";
import { parseTabFromHash, type NavTab } from "./routes.ts";
import { ContentView } from "./ContentView.tsx";
import { Icon } from "./Icon.tsx";
import { HomeView } from "./HomeView.tsx";
import { LearningView } from "./LearningView.tsx";
import { LibraryView } from "./LibraryView.tsx";
import { ReviewView } from "./ReviewView.tsx";
import { ProgressView } from "./ProgressView.tsx";
import { SettingsView } from "./SettingsView.tsx";

function getTabFromHash(): NavTab {
  if (typeof window === "undefined") return "home";
  return parseTabFromHash(window.location.hash);
}

export const App: FC = () => {
  const [isReady, setIsReady] = useState(false);
  const [currentTab, setCurrentTab] = useState<NavTab>(() => getTabFromHash());
  const [selectedLanguage, setSelectedLanguage] = useState<Language>("en");
  const [sessionLimit, setSessionLimit] = useState<SessionLimit>(6);
  const [decks, setDecks] = useState<Deck[]>([]);
  const [cards, setCards] = useState<Card[]>([]);
  const [srsItems, setSrsItems] = useState<SrsItem[]>([]);
  const [receipts, setReceipts] = useState<ReviewReceipt[]>([]);
  const [activeSession, setActiveSession] = useState<LearningSessionState | null>(null);
  const [otherLanguageActiveSession, setOtherLanguageActiveSession] = useState<LearningSessionState | null>(null);
  const [isStudying, setIsStudying] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [storageMode, setStorageMode] = useState<"indexeddb" | "memory">("indexeddb");

  // Phản chiếu isStudying để bộ lắng nghe hashchange không đẩy người học ra khỏi phiên vừa bắt đầu.
  const isStudyingRef = useRef(false);
  useEffect(() => {
    isStudyingRef.current = isStudying;
  }, [isStudying]);

  /** Vào màn học: về tab Hôm nay nhưng KHÔNG tắt trạng thái đang học (handleNavigateTab sẽ tắt nó). */
  const enterStudy = useCallback(() => {
    isStudyingRef.current = true;
    setFocusMode(false);
    setCurrentTab("home");
    if (typeof window !== "undefined" && window.location.hash !== "#home") {
      window.location.hash = "#home";
    }
    setIsStudying(true);
  }, []);

  // Tab navigation that reflects in URL hash without triggering page reloads
  const handleNavigateTab = useCallback((tab: NavTab) => {
    setIsStudying(false);
    setFocusMode(false);
    setCurrentTab(tab);

    if (typeof window !== "undefined") {
      const targetHash = `#${tab}`;
      if (window.location.hash !== targetHash) {
        window.location.hash = targetHash;
      }
    }
  }, []);

  // Listen to browser Back/Forward (hashchange)
  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleHashChange = () => {
      const targetTab = getTabFromHash();
      if (isStudyingRef.current && targetTab === "home") return;
      setCurrentTab(targetTab);
      setIsStudying(false);
      setFocusMode(false);
    };

    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  const loadData = useCallback(async () => {
    try {
      const [d, c, sr, r, allSessions] = await Promise.all([
        repository.getDecks(),
        repository.getCards(),
        repository.getSrsItems(),
        repository.getReceipts(),
        repository.getAllSessions(),
      ]);
      setDecks(d);
      setCards(c);
      setSrsItems(sr);
      setReceipts(r);

      // Phiên dở dang mới nhất của ngôn ngữ đang học / của ngôn ngữ khác
      const byNewest = [...allSessions]
        .filter((sess) => !sess.isComplete)
        .sort((x, y) => y.updatedAt.localeCompare(x.updatedAt));
      setActiveSession(byNewest.find((sess) => sess.language === selectedLanguage) ?? null);
      setOtherLanguageActiveSession(byNewest.find((sess) => sess.language !== selectedLanguage) ?? null);
    } catch {
      // Graceful fallback if storage read encounters errors
    }
  }, [selectedLanguage]);

  // Khởi tạo kho đúng một lần.
  useEffect(() => {
    (async () => {
      if (typeof navigator !== "undefined" && navigator.storage && navigator.storage.persist) {
        try {
          await navigator.storage.persist();
        } catch {
          // Non-blocking
        }
      }
      await repository.init();
      setStorageMode(repository.storageMode);
      setIsReady(true);
    })();
  }, []);

  useEffect(() => {
    if (isReady) void loadData();
  }, [isReady, loadData]);

  const todayStr = useMemo(() => localDateString(), []);

  const dueCount = useMemo(() => {
    const langCardIds = new Set(cards.filter((c) => c.language === selectedLanguage).map((c) => c.id));
    return srsItems.filter(
      (item) => langCardIds.has(item.cardId) && item.lastReviewedAt !== null && item.nextReviewDate <= todayStr
    ).length;
  }, [cards, srsItems, selectedLanguage, todayStr]);

  const confirmReplaceActiveSession = (language: Language): boolean => {
    const existing = activeSession && activeSession.language === language && !activeSession.isComplete;
    if (!existing) return true;
    return window.confirm(
      "Bạn đang có một phiên học dở dang. Bắt đầu phiên mới sẽ bỏ phiên đó (các thẻ đã hoàn tất vẫn được lưu lịch ôn). Tiếp tục?"
    );
  };

  const beginSession = async (session: LearningSessionState) => {
    await repository.saveSession(session);
    await repository.abandonIncompleteSessions(session.language, session.id);
    setActiveSession(session);
    setSelectedLanguage(session.language);
    enterStudy();
  };

  const handleStartSession = async (deckId: string) => {
    const deck = decks.find((d) => d.id === deckId);
    if (!deck) return;
    if (!confirmReplaceActiveSession(deck.language)) return;

    // Chọn từ mới trước, rồi từ đến hạn; không còn lấy N thẻ đầu của bộ mỗi lần.
    const chosen = selectSessionCards({
      cards: cards.filter((c) => c.deckId === deckId),
      srsItems,
      limit: sessionLimit,
      priority: "new-first",
    });
    if (chosen.length === 0) return;

    await beginSession(
      startLearningSession({
        deckId,
        language: deck.language,
        cards,
        limit: sessionLimit,
        cardIds: chosen.map((c) => c.id),
        mode: "learn",
      })
    );
  };

  /** Ôn tập: tối đa 10 thẻ mỗi phiên, thẻ thuộc bất kỳ bộ nào, bắt đầu bằng gọi nhớ. */
  const handleStartReviewSession = async (cardIds: string[]) => {
    const wanted = new Set(cardIds);
    const ordered = cardIds.filter((id) => cards.some((c) => c.id === id));
    if (ordered.length === 0 || wanted.size === 0) return;
    if (!confirmReplaceActiveSession(selectedLanguage)) return;

    const picked = ordered.slice(0, 10);
    await beginSession(
      startLearningSession({
        deckId: `review-${selectedLanguage}`,
        language: selectedLanguage,
        cards,
        limit: (picked.length <= 3 ? 3 : picked.length <= 6 ? 6 : 10) as SessionLimit,
        cardIds: picked,
        mode: "review",
      })
    );
  };

  const handleResumeSession = () => {
    if (activeSession && !activeSession.isComplete) {
      enterStudy();
    }
  };

  const handleResumeOtherSession = (otherSession: LearningSessionState) => {
    setSelectedLanguage(otherSession.language);
    setActiveSession(otherSession);
    setOtherLanguageActiveSession(null);
    enterStudy();
  };

  const handlePauseSession = () => {
    setIsStudying(false);
    setFocusMode(false);
    loadData();
  };

  const handleFinishSession = () => {
    setIsStudying(false);
    setFocusMode(false);
    setActiveSession(null);
    loadData();
  };

  const handleViewSchedule = () => {
    setIsStudying(false);
    setFocusMode(false);
    handleNavigateTab("progress");
    loadData();
  };

  if (!isReady) {
    return (
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", height: "100vh" }}>
        <p style={{ color: "var(--text-secondary)" }}>Đang nạp Mr. Đậu Language...</p>
      </div>
    );
  }

  return (
    <div className="app-container">
      <AppHeader
        currentTab={currentTab}
        onTabChange={handleNavigateTab}
        selectedLanguage={selectedLanguage}
        onLanguageChange={(lang) => {
          setSelectedLanguage(lang);
          setActiveSession(null);
        }}
        isLanguageLocked={isStudying}
        focusMode={focusMode}
        dueCount={dueCount}
      />

      {storageMode === "memory" && (
        <div className="storage-warning" role="alert">
          <Icon name="shield" size={18} />
          <span>
            Trình duyệt không cho lưu dữ liệu lâu dài (có thể bạn đang ở chế độ riêng tư). Tiến độ sẽ mất khi đóng
            trang — hãy dùng cửa sổ thường hoặc bấm “Dữ liệu” để sao lưu.
          </span>
        </div>
      )}

      <main className="app-main" role="main">
        {currentTab === "home" && (
          <>
            {isStudying && activeSession ? (
              <LearningView
                session={activeSession}
                allCards={cards}
                allSrsItems={srsItems}
                focusMode={focusMode}
                onToggleFocusMode={() => setFocusMode((prev) => !prev)}
                onPauseSession={handlePauseSession}
                onFinishSession={handleFinishSession}
                onViewSchedule={handleViewSchedule}
              />
            ) : (
              <HomeView
                decks={decks}
                selectedLanguage={selectedLanguage}
                sessionLimit={sessionLimit}
                onSessionLimitChange={setSessionLimit}
                activeSession={activeSession}
                onStartSession={handleStartSession}
                onResumeSession={handleResumeSession}
                srsItems={srsItems}
                cards={cards}
                dueCount={dueCount}
                onNavigateTab={(tab) => handleNavigateTab(tab)}
                otherLanguageActiveSession={otherLanguageActiveSession}
                onResumeOtherSession={handleResumeOtherSession}
              />
            )}
          </>
        )}

        {currentTab === "library" && (
          <LibraryView
            cards={cards}
            decks={decks}
            srsItems={srsItems}
            selectedLanguage={selectedLanguage}
          />
        )}

        {currentTab === "content" && (
          <ContentView
            decks={decks}
            cards={cards}
            selectedLanguage={selectedLanguage}
            onDataChanged={loadData}
          />
        )}

        {currentTab === "review" && (
          <ReviewView
            cards={cards}
            srsItems={srsItems}
            selectedLanguage={selectedLanguage}
            onStartReviewSession={handleStartReviewSession}
          />
        )}

        {currentTab === "progress" && (
          <ProgressView
            cards={cards}
            srsItems={srsItems}
            receipts={receipts}
          />
        )}

        {currentTab === "settings" && (
          <SettingsView onDataChanged={loadData} />
        )}
      </main>
    </div>
  );
};

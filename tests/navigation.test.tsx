import { JSDOM } from "jsdom";
import ReactDOMServer from "react-dom/server";
import { repository } from "../src/storage/repository.ts";
import { HomeView } from "../src/app/HomeView.tsx";
import { INITIAL_CATALOG } from "../src/data/initial.ts";
import { startLearningSession } from "../src/domain/learning.ts";
import type { LearningSessionState } from "../src/domain/model.ts";
import { parseTabFromHash } from "../src/app/routes.ts";
import { assert } from "./helpers.ts";

console.log("Testing navigation, multi-language sessions, and URL resilience...");

// Test 1: URL Hash parsing and invalid URL fallback (dùng đúng hàm của ứng dụng)
assert(parseTabFromHash("#home") === "home", "Hash #home should resolve to home");
assert(parseTabFromHash("#library") === "library", "Hash #library should resolve to library");
assert(parseTabFromHash("#content") === "content", "Hash #content should resolve to content");
assert(parseTabFromHash("#review") === "review", "Hash #review should resolve to review");
assert(parseTabFromHash("#progress") === "progress", "Hash #progress should resolve to progress");
assert(parseTabFromHash("#settings") === "settings", "Hash #settings should resolve to settings");
assert(parseTabFromHash("#/Review") === "review", "Hash is case-insensitive and tolerates #/");
assert(parseTabFromHash("#invalid_route") === "home", "Invalid hash should safely fallback to home");
assert(parseTabFromHash("") === "home", "Empty hash should fallback to home");

// Test 2: Multi-language session isolation (No data mixing)
await repository.init();

const enDeck = INITIAL_CATALOG.decks.find((d) => d.language === "en")!;
const koDeck = INITIAL_CATALOG.decks.find((d) => d.language === "ko")!;

const enSession = startLearningSession({
  deckId: enDeck.id,
  language: "en",
  cards: INITIAL_CATALOG.cards,
  limit: 6,
  sessionId: "test-en-session-unique",
});

const koSession = startLearningSession({
  deckId: koDeck.id,
  language: "ko",
  cards: INITIAL_CATALOG.cards,
  limit: 6,
  sessionId: "test-ko-session-unique",
});

await repository.saveSession(enSession);
await repository.saveSession(koSession);

const allSessions = await repository.getAllSessions();
const storedEn = allSessions.find((s) => s.id === "test-en-session-unique");
const storedKo = allSessions.find((s) => s.id === "test-ko-session-unique");

assert(storedEn !== undefined, "English session must exist in storage");
assert(storedKo !== undefined, "Korean session must exist in storage");
assert(storedEn?.language === "en", "English session must retain 'en' language");
assert(storedKo?.language === "ko", "Korean session must retain 'ko' language");
assert(storedEn?.deckId === enDeck.id, "English session must retain English deck ID");
assert(storedKo?.deckId === koDeck.id, "Korean session must retain Korean deck ID");

// Verify card IDs are distinct
const hasOverlap = storedEn?.cardIds.some((id) => storedKo?.cardIds.includes(id));
assert(!hasOverlap, "Card IDs between different language sessions must not overlap");

// Test 3: HomeView renders otherLanguageActiveSession notice
const samplePausedEnSession: LearningSessionState = {
  ...enSession,
  currentIndex: 2,
};

const htmlHomeWithOther = ReactDOMServer.renderToString(
  <HomeView
    decks={INITIAL_CATALOG.decks}
    selectedLanguage="ko" // User is currently looking at Korean
    sessionLimit={6}
    onSessionLimitChange={() => {}}
    activeSession={null}
    onStartSession={() => {}}
    onResumeSession={() => {}}
    srsItems={[]}
    otherLanguageActiveSession={samplePausedEnSession}
    onResumeOtherSession={() => {}}
  />
);

const dom = new JSDOM(htmlHomeWithOther);
const doc = dom.window.document;

const otherNotice = doc.querySelector(".other-session-notice");
assert(otherNotice !== null, "HomeView must render notice for paused session in other language");
assert(
  otherNotice?.textContent?.includes("Tiếng Anh") === true,
  "Notice must specify the other language name (Tiếng Anh)"
);
assert(
  otherNotice?.textContent?.includes("Tiếp tục phiên này") === true,
  "Notice must provide 'Tiếp tục phiên này' action button"
);
assert(
  otherNotice?.textContent?.includes("3/6") === true,
  "Notice must show correct 1-based progress (from currentIndex 2 -> word 3/6)"
);

console.log("All navigation and multi-language session tests passed!");

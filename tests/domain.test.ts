// Giả lập thiết bị ở Việt Nam (UTC+7) để kiểm tra lỗi ngày UTC.
process.env.TZ = "Asia/Ho_Chi_Minh";

import type { Card, SrsItem } from "../src/domain/model.ts";
import { addDaysLocal, localDateString } from "../src/domain/dates.ts";
import { shuffleSeeded } from "../src/domain/random.ts";
import { buildChoices } from "../src/domain/choices.ts";
import { isAcceptedAnswer, maskTermInSentence, normalizeAnswer } from "../src/domain/answers.ts";
import {
  calculateRetentionEstimate,
  calculateSrsReview,
  outcomeFromMistakes,
} from "../src/domain/scheduler.ts";
import {
  mistakesForCard,
  revealAnswer,
  selectSessionCards,
  startLearningSession,
  submitRecall,
  submitRecognition,
} from "../src/domain/learning.ts";
import { SAMPLE_CARDS, assert } from "./helpers.ts";

console.log("Testing dates, answers, choices, scheduling and session selection...");

function makeCard(partial: Partial<Card> & Pick<Card, "id" | "term" | "meaning">): Card {
  return {
    deckId: "d1",
    language: "en",
    phonetic: "",
    exampleSentence: "",
    exampleTranslation: "",
    distractors: [],
    ...partial,
  };
}

function makeSrs(cardId: string, partial: Partial<SrsItem> = {}): SrsItem {
  return {
    cardId,
    repetitions: 0,
    intervalDays: 0,
    easeFactor: 2.5,
    nextReviewDate: "2026-10-20",
    lastReviewedAt: null,
    lapseCount: 0,
    ...partial,
  };
}

// ---- Ngày địa phương (UTC+7)
const lateUtc = new Date("2026-10-19T20:00:00Z"); // 03:00 ngày 20/10 tại Việt Nam
assert(lateUtc.toISOString().split("T")[0] === "2026-10-19", "tiền đề: ngày UTC là 19/10");
assert(localDateString(lateUtc) === "2026-10-20", "ngày địa phương phải là 20/10, không phải ngày UTC");
assert(addDaysLocal(new Date("2026-10-30T10:00:00+07:00"), 3) === "2026-11-02", "cộng ngày qua cuối tháng");

// ---- Chấm chất lượng theo số lỗi
assert(outcomeFromMistakes(0) === "correct", "0 lỗi = correct");
assert(outcomeFromMistakes(1) === "hard" && outcomeFromMistakes(2) === "hard", "1–2 lỗi = hard");
assert(outcomeFromMistakes(3) === "again" && outcomeFromMistakes(9) === "again", "3+ lỗi = again");

// ---- Lịch ôn theo chất lượng
const now = new Date("2026-10-20T08:00:00+07:00");
const mature = makeSrs("c", { repetitions: 3, intervalDays: 10, easeFactor: 2.5, lastReviewedAt: "x" });
const good = calculateSrsReview({ item: mature, outcome: "correct", sessionId: "s1", now });
const hard = calculateSrsReview({ item: mature, outcome: "hard", sessionId: "s1", now });
const again = calculateSrsReview({ item: mature, outcome: "again", sessionId: "s1", now });
assert(good.updatedItem.intervalDays === 25, "correct: 10 × 2.5 = 25 ngày");
assert(hard.updatedItem.intervalDays === 12, "hard: 10 × 1.2 = 12 ngày");
assert(hard.updatedItem.repetitions === 3, "hard không tăng số lần lặp");
assert(again.updatedItem.intervalDays === 1 && again.updatedItem.repetitions === 0, "again: về 1 ngày, lặp 0");
assert(again.updatedItem.lapseCount === 1, "again tính một lần quên");
assert(good.updatedItem.nextReviewDate === "2026-11-14", "ngày hẹn theo lịch địa phương");
assert(good.receipt.id === "receipt-s1-c", "mã biên nhận xác định theo phiên + thẻ");
assert(
  calculateSrsReview({ item: mature, outcome: "correct", sessionId: "s1", now }).receipt.id === good.receipt.id,
  "tính lại cùng phiên/thẻ cho cùng mã biên nhận (chống ghi trùng)"
);

// ---- Chỉ số ôn tập không còn luôn 100%
const items = [makeSrs("a", { lastReviewedAt: "x", repetitions: 1 }), makeSrs("b", { lastReviewedAt: "x", repetitions: 1 })];
const receipts = [
  { ...good.receipt, id: "r1", cardId: "a", outcome: "correct" as const },
  { ...good.receipt, id: "r2", cardId: "b", outcome: "again" as const },
];
assert(calculateRetentionEstimate(items, receipts) === 50, "1 đúng + 1 quên = 50%");

// ---- Xáo trộn thật sự và ổn định
const base = ["a", "b", "c", "d"];
assert(JSON.stringify(shuffleSeeded(base, "x")) === JSON.stringify(shuffleSeeded(base, "x")), "cùng hạt giống cùng thứ tự");
assert([...shuffleSeeded(base, "y")].sort().join("") === "abcd", "xáo trộn là hoán vị, không mất phần tử");
const positions = new Set<number>();
for (let i = 0; i < 40; i++) positions.add(shuffleSeeded(base, `seed-${i}`).indexOf("a"));
assert(positions.size === 4, "đáp án xuất hiện ở cả 4 vị trí qua các hạt giống khác nhau");

// ---- Lựa chọn trắc nghiệm
const target = SAMPLE_CARDS[0]!;
const normalChoices = buildChoices({ card: target, pool: SAMPLE_CARDS, seed: "s|c|0" });
assert(normalChoices.length === 4 && normalChoices.includes(target.meaning), "đủ 4 lựa chọn gồm đáp án đúng");
assert(new Set(normalChoices.map(normalizeAnswer)).size === 4, "không có hai lựa chọn trùng");

const lonely = makeCard({ id: "x1", term: "alpha", meaning: "chữ cái đầu", distractors: ["chữ cái đầu"] });
const others = ["beta", "gamma", "delta", "epsilon"].map((t, i) =>
  makeCard({ id: `o${i}`, term: t, meaning: `nghĩa ${i}` })
);
const filled = buildChoices({ card: lonely, pool: [lonely, ...others], seed: "k" });
assert(filled.length === 4, "thiếu đáp án nhiễu thì bù từ thẻ khác");
assert(filled.filter((c) => c === "chữ cái đầu").length === 1, "đáp án nhiễu trùng nghĩa bị loại");
const alone = buildChoices({ card: lonely, pool: [lonely], seed: "k" });
assert(alone.length === 1, "không đủ dữ liệu thì không bịa lựa chọn");

// ---- Kiểm tra đáp án
const hello = makeCard({ id: "zh1", language: "zh", term: "你好", meaning: "xin chào", phonetic: "nǐ hǎo" });
assert(isAcceptedAnswer(hello, "你好"), "chữ Hán đúng");
assert(isAcceptedAnswer(hello, "你好！"), "dấu câu toàn góc bị bỏ qua");
assert(isAcceptedAnswer(hello, "ni hao"), "pinyin không dấu được chấp nhận");
assert(isAcceptedAnswer(hello, "Nǐ  Hǎo"), "pinyin có dấu, khác hoa/thường, thừa khoảng trắng");
assert(!isAcceptedAnswer(hello, "谢谢"), "đáp án sai bị từ chối");
assert(!isAcceptedAnswer(hello, "   "), "chuỗi rỗng không hợp lệ");

const water = makeCard({ id: "ja1", language: "ja", term: "水", meaning: "nước", phonetic: "みず" });
assert(isAcceptedAnswer(water, "みず") && isAcceptedAnswer(water, "水"), "kana hoặc kanji đều đúng");

const full = makeCard({ id: "en1", term: "commute", meaning: "đi làm" });
assert(isAcceptedAnswer(full, "ＣＯＭＭＵＴＥ"), "chữ latin toàn góc được chuẩn hóa NFKC");
assert(!isAcceptedAnswer(full, "commuter"), "từ gần giống vẫn sai");

const korean = makeCard({ id: "ko1", language: "ko", term: "감사합니다", meaning: "cảm ơn" });
const decomposed = "감사합니다".normalize("NFD");
assert(isAcceptedAnswer(korean, decomposed), "Hangul tách jamo vẫn khớp sau NFKC");

const alt = makeCard({ id: "en2", term: "color", meaning: "màu", altAnswers: ["colour"] });
assert(isAcceptedAnswer(alt, "colour"), "đáp án phụ do người soạn khai báo");

// ---- Che từ trong câu ví dụ
assert(maskTermInSentence("Her daily commute takes forty minutes.", "commute") === "Her daily ＿＿＿ takes forty minutes.", "che từ tiếng Anh");
assert(maskTermInSentence("They commute together.", "commute")?.includes("＿＿＿ together") === true, "che đúng từ ở giữa câu");
assert(maskTermInSentence("He commutes by train.", "commute") === "He ＿＿＿ by train.", "che cả biến thể commutes");
assert(maskTermInSentence("我喜欢你好的人", "你好") === "我喜欢＿＿＿的人", "che chuỗi CJK");
assert(maskTermInSentence("水を飲みます。", "水") === "＿＿＿を飲みます。", "che kanji");
assert(maskTermInSentence("雨が降っても行きます。", "〜ても") === "雨が降っ＿＿＿行きます。", "mẫu ngữ pháp bỏ dấu ~ khi che");
assert(maskTermInSentence("Totally different.", "commute") === null, "không có từ trong câu thì null");

// ---- Chọn thẻ cho phiên
const cards = ["n1", "n2", "d1", "d2", "u1"].map((id) => makeCard({ id, term: id, meaning: id }));
const srs: SrsItem[] = [
  makeSrs("n1"),
  makeSrs("n2"),
  makeSrs("d1", { lastReviewedAt: "x", nextReviewDate: "2026-10-19" }),
  makeSrs("d2", { lastReviewedAt: "x", nextReviewDate: "2026-10-18" }),
  makeSrs("u1", { lastReviewedAt: "x", nextReviewDate: "2026-10-25" }),
];
const newFirst = selectSessionCards({ cards, srsItems: srs, limit: 4, today: "2026-10-20" }).map((c) => c.id);
assert(newFirst.join() === "n1,n2,d2,d1", "học bộ: từ mới trước, rồi từ quá hạn lâu nhất");
const dueFirst = selectSessionCards({ cards, srsItems: srs, limit: 3, today: "2026-10-20", priority: "due-first" }).map((c) => c.id);
assert(dueFirst.join() === "d2,d1,n1", "học thông minh: từ đến hạn trước");
const learned = selectSessionCards({ cards: [cards[2]!, cards[4]!], srsItems: srs, limit: 6, today: "2026-10-20" }).map((c) => c.id);
assert(learned.join() === "d1,u1", "không còn từ mới thì vẫn có bài (đến hạn rồi sắp đến hạn)");

// ---- Khởi tạo phiên
const learn = startLearningSession({ deckId: "d1", language: "en", cards, limit: 3, srsItems: srs });
assert(learn.currentStep === "context" && learn.mode === "learn", "phiên học mới bắt đầu bằng ngữ cảnh");
assert(learn.cardIds.join() === "n1,n2,d2", "phiên học chọn theo lịch ôn, không lấy N thẻ đầu");
const review = startLearningSession({
  deckId: "mix",
  language: "en",
  cards,
  limit: 3,
  cardIds: ["d1", "u1"],
  mode: "review",
});
assert(review.currentStep === "recall" && review.mode === "review", "phiên ôn tập bắt đầu bằng gọi nhớ");
assert(review.cardIds.join() === "d1,u1", "phiên ôn tập giữ đúng danh sách thẻ, kể cả thẻ khác bộ");

// ---- Đếm lỗi cộng dồn
const card = SAMPLE_CARDS[0]!;
let s = startLearningSession({ deckId: "test-deck", language: "en", cards: SAMPLE_CARDS, limit: 3 });
s = submitRecognition({ ...s, currentStep: "recognition" }, card, "sai").nextState;
assert(mistakesForCard(s, card.id) === 1, "chọn sai tăng bộ đếm lỗi");
s = submitRecall({ ...s, currentStep: "recall" }, card, "sai").nextState;
assert(mistakesForCard(s, card.id) === 2, "gõ sai tăng bộ đếm lỗi");
assert(outcomeFromMistakes(mistakesForCard(s, card.id)) === "hard", "2 lỗi → hard");
const given = revealAnswer(s, card);
assert(outcomeFromMistakes(mistakesForCard(given, card.id)) === "again", "bấm không nhớ → again");
assert(given.currentStep === "context", "sau khi xem đáp án quay về bước ngữ cảnh");
const done = submitRecall({ ...s, currentStep: "recall" }, card, card.term);
assert(mistakesForCard(done.nextState, card.id) === 2, "số lỗi được giữ lại khi hoàn thành thẻ");

// ---- Mẫu ngữ pháp có biến thể và chỗ trống
const ko1 = makeCard({ id: "g1", language: "ko", term: "-아서/어서", meaning: "vì nên", kind: "grammar" });
assert(isAcceptedAnswer(ko1, "아서") && isAcceptedAnswer(ko1, "어서") && isAcceptedAnswer(ko1, "-아서/어서"), "mẫu có '/': gõ một trong hai dạng đều đúng");
const ko2 = makeCard({ id: "g2", language: "ko", term: "-(으)세요", meaning: "hãy", kind: "grammar" });
assert(isAcceptedAnswer(ko2, "세요") && isAcceptedAnswer(ko2, "으세요"), "mẫu có '(으)': có hoặc không có 으 đều đúng");
assert(maskTermInSentence("여기에 앉으세요.", "-(으)세요") === "여기에 앉＿＿＿.", "che biến thể có (으)");
assert(maskTermInSentence("비가 와서 집에 있어요.", "-아서/어서") === null, "dạng rút gọn (와서) không khớp biến thể nào thì không che (không đoán bừa)");
const zhPattern = makeCard({ id: "g3", language: "zh", term: "因为……所以……", meaning: "vì nên", kind: "grammar" });
assert(maskTermInSentence("因为下雨，所以我们没去。", zhPattern.term) === "＿＿＿下雨，＿＿＿我们没去。", "che cả hai đoạn của mẫu có ……");
assert(maskTermInSentence("今天太热了。", "太……了") === "今天＿＿＿热＿＿＿。", "che 太 và 了");
assert(maskTermInSentence("他比我高。", "比") === "他＿＿＿我高。", "mẫu một chữ vẫn che bình thường");

console.log("Domain tests passed!");

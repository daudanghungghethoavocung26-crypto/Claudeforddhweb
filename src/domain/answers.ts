import type { Card } from "./model.ts";

/** Bỏ dấu phụ (thanh điệu pinyin, dấu latin) nhưng không đụng tới chữ Hàn/Nhật/Hán. */
function stripMarks(input: string): string {
  return input.normalize("NFD").replace(/\p{M}/gu, "").normalize("NFC");
}

/**
 * Chuẩn hóa để so sánh đáp án: NFKC (gộp chữ toàn/bán góc, ghép jamo Hàn),
 * chữ thường, bỏ khoảng trắng và mọi dấu câu/ký hiệu (kể cả 。、！？ toàn góc).
 */
export function normalizeAnswer(input: string): string {
  return input.normalize("NFKC").toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, "");
}

const LATIN_ONLY = /^[\p{Script=Latin}\p{N}]*$/u;

/** Với chữ latin (pinyin, romaji, tiếng Anh) bỏ cả dấu phụ để gõ không dấu vẫn đúng. */
function foldAnswer(input: string): string {
  const base = normalizeAnswer(input);
  if (LATIN_ONLY.test(stripMarks(base))) {
    return normalizeAnswer(stripMarks(input));
  }
  return base;
}

/**
 * Mẫu ngữ pháp thường viết gộp nhiều biến thể: "-아서/어서", "-(으)세요", "太……了".
 * Trả về các dạng người học có thể gõ: tách theo "/", và với "(x)" thì có cả dạng có và không có x.
 */
export function expandPattern(term: string): string[] {
  const result = new Set<string>([term]);
  for (const part of term.split(/[/／]/)) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    result.add(trimmed);
    if (/[(（][^)）]*[)）]/.test(trimmed)) {
      result.add(trimmed.replace(/[(（]([^)）]*)[)）]/g, "$1"));
      result.add(trimmed.replace(/[(（][^)）]*[)）]/g, ""));
    }
  }
  return [...result].map((v) => v.trim()).filter((v) => v.length > 0);
}

/**
 * Danh sách đáp án chấp nhận cho thẻ:
 * - chính từ/mẫu câu,
 * - các đáp án phụ do người soạn khai báo (altAnswers),
 * - phiên âm của tiếng Trung (pinyin) và tiếng Nhật (kana) để người học chưa có bộ gõ vẫn luyện được.
 */
export function acceptedAnswers(card: Card): string[] {
  const list = [...expandPattern(card.term), ...(card.altAnswers ?? [])];
  if ((card.language === "zh" || card.language === "ja") && card.phonetic.trim()) {
    list.push(card.phonetic);
  }
  return list.filter((item) => item.trim().length > 0);
}

export function isAcceptedAnswer(card: Card, typed: string): boolean {
  const attempt = foldAnswer(typed);
  if (!attempt) return false;
  return acceptedAnswers(card).some((candidate) => foldAnswer(candidate) === attempt);
}

const PATTERN_MARKS = /^[~〜～…\-－—·・\s]+|[~〜～…\-－—·・\s]+$/g;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Che từ mục tiêu trong câu ví dụ để làm bài điền chỗ trống.
 * Trả về null nếu không tìm thấy từ trong câu (khi đó không hiển thị câu gợi ý).
 */
export function maskTermInSentence(sentence: string, term: string): string | null {
  if (!sentence) return null;
  // Mẫu có chỗ trống ("太……了", "因为……所以……"): che từng đoạn cố định xuất hiện trong câu.
  if (/[…⋯]|\.{3,}/.test(term)) {
    const segments = term.split(/[…⋯]+|\.{3,}/).map((x) => x.replace(PATTERN_MARKS, "").trim()).filter(Boolean);
    let masked = sentence;
    let hits = 0;
    for (const segment of segments) {
      const next = maskOnce(masked, segment);
      if (next !== null) {
        masked = next;
        hits += 1;
      }
    }
    return hits > 0 ? masked : null;
  }
  for (const variant of expandPattern(term)) {
    const masked = maskOnce(sentence, variant);
    if (masked !== null) return masked;
  }
  return null;
}

function maskOnce(sentence: string, term: string): string | null {
  const core = term.replace(PATTERN_MARKS, "").trim();
  if (!sentence || core.length === 0) return null;
  const blank = "＿＿＿";

  if (/^[\p{Script=Latin}\p{N}\s'’-]+$/u.test(core)) {
    const pattern = new RegExp(`(^|[^\\p{L}])(${escapeRegExp(core)}[\\p{L}]*)`, "iu");
    if (!pattern.test(sentence)) return null;
    return sentence.replace(pattern, (_match, lead: string) => `${lead}${blank}`);
  }

  const index = sentence.indexOf(core);
  if (index < 0) return null;
  return sentence.slice(0, index) + blank + sentence.slice(index + core.length);
}

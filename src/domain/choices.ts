import type { Card } from "./model.ts";
import { shuffleSeeded } from "./random.ts";
import { normalizeAnswer } from "./answers.ts";

export interface BuildChoicesInput {
  card: Card;
  /** Các thẻ khác dùng để bù đáp án nhiễu khi thẻ khai báo chưa đủ. */
  pool: readonly Card[];
  /** Hạt giống ổn định: cùng phiên + cùng thẻ + cùng lần thử thì cùng thứ tự. */
  seed: string;
  count?: number;
}

/**
 * Tạo các lựa chọn nghĩa. Thứ tự được xáo thật sự (không đoán được từ độ dài chuỗi).
 * Nếu thẻ khai báo ít hơn (count-1) đáp án nhiễu, bù từ các thẻ cùng ngôn ngữ và cùng loại,
 * ưu tiên cùng bộ. Không bao giờ có hai lựa chọn trùng nghĩa.
 */
export function buildChoices({ card, pool, seed, count = 4 }: BuildChoicesInput): string[] {
  const used = new Set<string>([normalizeAnswer(card.meaning)]);
  const wrong: string[] = [];

  const take = (text: string) => {
    const key = normalizeAnswer(text);
    if (!key || used.has(key)) return false;
    used.add(key);
    wrong.push(text);
    return true;
  };

  for (const d of card.distractors) {
    if (wrong.length >= count - 1) break;
    take(d);
  }

  if (wrong.length < count - 1) {
    const sameLanguage = pool.filter(
      (c) => c.id !== card.id && c.language === card.language && (c.kind ?? "vocab") === (card.kind ?? "vocab")
    );
    const sameDeck = shuffleSeeded(sameLanguage.filter((c) => c.deckId === card.deckId), `${seed}|deck`);
    const others = shuffleSeeded(sameLanguage.filter((c) => c.deckId !== card.deckId), `${seed}|other`);
    for (const c of [...sameDeck, ...others]) {
      if (wrong.length >= count - 1) break;
      take(c.meaning);
    }
  }

  return shuffleSeeded([card.meaning, ...wrong], seed);
}

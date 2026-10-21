import type { Card, ContentKind, Deck, Language } from "../domain/model.ts";
import { hashString } from "../domain/random.ts";
import { maskTermInSentence, normalizeAnswer } from "../domain/answers.ts";
import { parseCsv, toCsv } from "./csv.ts";

export const MAX_IMPORT_ROWS = 5000;
export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

/** Các cột chuẩn của tệp nhập. Tiêu đề tiếng Việt và vài cách gọi khác được quy về các khóa này. */
export const CSV_COLUMNS = [
  "language",
  "kind",
  "deck",
  "certificate",
  "level",
  "topic",
  "term",
  "reading",
  "meaning",
  "example",
  "example_translation",
  "note",
  "wrong1",
  "wrong2",
  "wrong3",
  "alts",
  "tags",
] as const;

type ColumnKey = (typeof CSV_COLUMNS)[number] | "deck_description";

const HEADER_ALIASES: Record<string, ColumnKey> = {
  language: "language", lang: "language", ngon_ngu: "language",
  kind: "kind", type: "kind", loai: "kind",
  deck: "deck", bo: "deck", bo_tu: "deck", ten_bo: "deck",
  certificate: "certificate", cert: "certificate", exam: "certificate", chung_chi: "certificate", ky_thi: "certificate",
  level: "level", cap_do: "level", trinh_do: "level",
  topic: "topic", chu_de: "topic",
  term: "term", word: "term", pattern: "term", tu: "term", tu_vung: "term", mau_cau: "term",
  reading: "reading", phonetic: "reading", pronunciation: "reading", phien_am: "reading", cach_doc: "reading",
  meaning: "meaning", nghia: "meaning", y_nghia: "meaning",
  example: "example", example_sentence: "example", vi_du: "example", cau_vi_du: "example",
  example_translation: "example_translation", translation: "example_translation", dich_vi_du: "example_translation", dich: "example_translation",
  note: "note", explanation: "note", ghi_chu: "note", giai_thich: "note",
  wrong1: "wrong1", wrong_1: "wrong1", sai1: "wrong1", sai_1: "wrong1",
  wrong2: "wrong2", wrong_2: "wrong2", sai2: "wrong2", sai_2: "wrong2",
  wrong3: "wrong3", wrong_3: "wrong3", sai3: "wrong3", sai_3: "wrong3",
  alts: "alts", alt: "alts", dap_an_phu: "alts",
  tags: "tags", tag: "tags", the: "tags",
  deck_description: "deck_description", description: "deck_description", mo_ta: "deck_description",
};

export type RowValues = Partial<Record<ColumnKey, string>>;

export interface RawRow {
  /** Số thứ tự hiển thị cho người dùng (dòng trong CSV, hoặc thẻ thứ n trong JSON). */
  number: number;
  values: RowValues;
}

export interface ParseResult {
  format: "csv" | "json";
  /** "Dòng" cho CSV, "Thẻ" cho JSON. */
  unit: string;
  rows: RawRow[];
  ignoredColumns: string[];
  fatal?: string;
}

export interface ImportDefaults {
  language?: Language;
  deck?: string;
  kind?: ContentKind;
  certificate?: string;
  level?: string;
  topic?: string;
}

export interface ImportIssue {
  level: "error" | "warning";
  row: number;
  message: string;
}

export interface DeckImportSummary {
  deckId: string;
  title: string;
  language: Language;
  newCards: number;
  updatedCards: number;
  unchangedCards: number;
}

export interface ImportPlan {
  parse: ParseResult;
  decks: Deck[];
  /** Chỉ gồm thẻ mới và thẻ có thay đổi; thẻ không đổi không cần ghi lại. */
  cards: Card[];
  summaries: DeckImportSummary[];
  issues: ImportIssue[];
  totals: {
    rows: number;
    newCards: number;
    updatedCards: number;
    unchangedCards: number;
    skippedDuplicates: number;
    errorRows: number;
    warnings: number;
  };
}

// ---------- Tiện ích chuẩn hóa

function stripDiacritics(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d").replace(/Đ/g, "D");
}

function canonicalHeader(header: string): string {
  return stripDiacritics(header)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export function slugify(value: string): string {
  const slug = stripDiacritics(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
  return slug || `x${hashString(value).toString(16)}`;
}

function parseLanguage(value: string | undefined): Language | null {
  if (!value) return null;
  const key = stripDiacritics(value).toLowerCase().trim();
  if (["en", "eng", "english", "anh", "tieng anh"].includes(key)) return "en";
  if (["ko", "kr", "kor", "korean", "han", "han quoc", "tieng han"].includes(key)) return "ko";
  if (["ja", "jp", "jpn", "japanese", "nhat", "tieng nhat"].includes(key)) return "ja";
  if (["zh", "cn", "zh-cn", "chinese", "trung", "tieng trung", "hoa", "tieng hoa"].includes(key)) return "zh";
  return null;
}

/** Suy ngôn ngữ từ tên kỳ thi khi tệp không có cột language. */
export function inferLanguageFromCertificate(certificate: string | undefined): Language | null {
  if (!certificate) return null;
  const key = stripDiacritics(certificate).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const first = key.split(" ")[0] ?? "";
  if (["ielts", "toeic", "toefl", "cefr", "cambridge", "pte"].includes(first)) return "en";
  if (["jlpt", "nat", "jtest"].includes(first)) return "ja";
  if (["topik", "klpt", "eps"].includes(first)) return "ko";
  if (["hsk", "hskk", "tocfl", "bct"].includes(first)) return "zh";
  return null;
}

const KIND_TITLE = { vocab: "Từ vựng", grammar: "Ngữ pháp" } as const;

function parseKind(value: string | undefined): ContentKind | null {
  if (!value) return null;
  const key = stripDiacritics(value).toLowerCase().trim();
  if (["vocab", "vocabulary", "word", "words", "tu vung", "tu"].includes(key)) return "vocab";
  if (["grammar", "ngu phap", "mau cau"].includes(key)) return "grammar";
  return null;
}

function splitList(value: string | undefined): string[] {
  if (!value) return [];
  return value
    .split(/[|｜]/)
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

function uniqueList(values: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const v of values) {
    const key = normalizeAnswer(v);
    if (key && !seen.has(key)) {
      seen.add(key);
      result.push(v);
    }
  }
  return result;
}

// ---------- Đọc tệp

function parseJsonPack(text: string): ParseResult {
  const empty: ParseResult = { format: "json", unit: "Thẻ", rows: [], ignoredColumns: [] };
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (err) {
    return { ...empty, fatal: `Tệp JSON không hợp lệ: ${err instanceof Error ? err.message : String(err)}` };
  }
  if (typeof data !== "object" || data === null) {
    return { ...empty, fatal: "Tệp JSON phải là một đối tượng gói nội dung." };
  }
  const pack = data as { format?: unknown; version?: unknown; decks?: unknown };
  if (pack.format !== "mr-dau-content-pack" || pack.version !== 1) {
    return { ...empty, fatal: 'Gói JSON cần có "format": "mr-dau-content-pack" và "version": 1.' };
  }
  if (!Array.isArray(pack.decks)) {
    return { ...empty, fatal: 'Gói JSON cần có mảng "decks".' };
  }

  const str = (v: unknown): string => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");
  const list = (v: unknown): string => (Array.isArray(v) ? v.map(str).filter(Boolean).join("|") : str(v));
  const rows: RawRow[] = [];

  for (const rawDeck of pack.decks as unknown[]) {
    const deck = (typeof rawDeck === "object" && rawDeck !== null ? rawDeck : {}) as Record<string, unknown>;
    const cards = Array.isArray(deck.cards) ? (deck.cards as unknown[]) : [];
    for (const rawCard of cards) {
      const card = (typeof rawCard === "object" && rawCard !== null ? rawCard : {}) as Record<string, unknown>;
      const wrong = Array.isArray(card.wrong) ? (card.wrong as unknown[]).map(str) : [];
      rows.push({
        number: rows.length + 1,
        values: {
          language: str(deck.language),
          kind: str(card.kind) || str(deck.kind),
          deck: str(deck.title),
          deck_description: str(deck.description),
          certificate: str(deck.certificate),
          level: str(deck.level),
          topic: str(deck.topic),
          term: str(card.term),
          reading: str(card.reading),
          meaning: str(card.meaning),
          example: str(card.example),
          example_translation: str(card.exampleTranslation),
          note: str(card.note),
          wrong1: wrong[0] ?? "",
          wrong2: wrong[1] ?? "",
          wrong3: wrong[2] ?? "",
          alts: list(card.alts),
          tags: list(card.tags),
        },
      });
    }
  }
  return { ...empty, rows };
}

function parseCsvRows(text: string): ParseResult {
  const base: ParseResult = { format: "csv", unit: "Dòng", rows: [], ignoredColumns: [] };
  const table = parseCsv(text);
  const header = table[0];
  if (!header) return { ...base, fatal: "Tệp trống." };

  const keys: Array<ColumnKey | null> = [];
  const ignored: string[] = [];
  for (const raw of header) {
    const key = HEADER_ALIASES[canonicalHeader(raw)] ?? null;
    keys.push(key);
    if (!key && raw.trim()) ignored.push(raw.trim());
  }
  if (!keys.includes("term") || !keys.includes("meaning")) {
    return {
      ...base,
      ignoredColumns: ignored,
      fatal: 'Dòng tiêu đề phải có tối thiểu cột "term" (từ/mẫu câu) và "meaning" (nghĩa). Hãy tải tệp mẫu để xem đúng định dạng.',
    };
  }

  const rows: RawRow[] = [];
  for (let i = 1; i < table.length; i++) {
    const cells = table[i] as string[];
    const values: RowValues = {};
    keys.forEach((key, index) => {
      if (key && cells[index] !== undefined && values[key] === undefined) values[key] = cells[index] as string;
    });
    rows.push({ number: i + 1, values });
  }
  return { ...base, rows, ignoredColumns: ignored };
}

/** Nhận văn bản của tệp (CSV hoặc JSON) và đọc thành các dòng thô. */
export function parseContentText(text: string): ParseResult {
  if (text.length > MAX_IMPORT_BYTES) {
    return {
      format: "csv",
      unit: "Dòng",
      rows: [],
      ignoredColumns: [],
      fatal: "Tệp lớn hơn 5 MB. Hãy tách thành nhiều tệp nhỏ hơn.",
    };
  }
  const trimmed = text.replace(/^\uFEFF/, "").trimStart();
  const result = trimmed.startsWith("{") ? parseJsonPack(trimmed) : parseCsvRows(text);
  if (!result.fatal && result.rows.length === 0) {
    return { ...result, fatal: "Không có dòng dữ liệu nào để nhập." };
  }
  if (!result.fatal && result.rows.length > MAX_IMPORT_ROWS) {
    return {
      ...result,
      rows: [],
      fatal: `Tệp có ${result.rows.length} dòng, vượt giới hạn ${MAX_IMPORT_ROWS} dòng mỗi lần nhập. Hãy tách tệp.`,
    };
  }
  return result;
}

// ---------- Lập kế hoạch nhập

const SCRIPT_CHECK: Record<Language, { test: RegExp; label: string } | null> = {
  en: null,
  ko: { test: /\p{Script=Hangul}/u, label: "chữ Hàn" },
  ja: { test: /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u, label: "chữ Nhật" },
  zh: { test: /\p{Script=Han}/u, label: "chữ Hán" },
};
const CJK_ANY = /[\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u;

export function makeDeckId(language: Language, title: string): string {
  return `imp-deck-${language}-${slugify(title)}`;
}

export function makeCardId(language: Language, deckTitle: string, kind: ContentKind, term: string): string {
  const hash = hashString(`${kind}|${normalizeAnswer(term)}`).toString(16).padStart(8, "0");
  return `imp-${language}-${slugify(deckTitle)}-${hash}`;
}

function sameCardContent(a: Card, b: Card): boolean {
  const pick = (c: Card) =>
    JSON.stringify([
      c.deckId, c.language, c.term, c.meaning, c.phonetic, c.exampleSentence, c.exampleTranslation,
      c.distractors, c.kind ?? "vocab", c.note ?? "", c.altAnswers ?? [], c.tags ?? [],
    ]);
  return pick(a) === pick(b);
}

export interface ExistingContent {
  cards: readonly Card[];
  decks: readonly Deck[];
}

interface DeckAccumulator {
  deck: Deck;
  kinds: Set<ContentKind>;
  cardIds: string[];
}

/**
 * Kiểm tra từng dòng và lập kế hoạch nhập mà chưa ghi gì vào kho.
 * - Dòng lỗi bị bỏ qua và nêu rõ lý do; các dòng hợp lệ vẫn nhập được.
 * - Mã thẻ xác định từ (ngôn ngữ, tên bộ, loại, từ) nên nhập lại cùng tệp sẽ cập nhật thay vì tạo trùng.
 * - Tiến độ học (lịch ôn) của thẻ đã có được giữ nguyên vì chỉ thẻ mới mới được tạo lịch.
 */
export function buildImportPlan(
  parse: ParseResult,
  existing: ExistingContent,
  defaults: ImportDefaults = {}
): ImportPlan {
  const issues: ImportIssue[] = [];
  const existingCards = new Map(existing.cards.map((c) => [c.id, c]));
  const existingDecks = new Map(existing.decks.map((d) => [d.id, d]));
  const accumulators = new Map<string, DeckAccumulator>();
  const planned = new Map<string, { card: Card; row: number }>();
  const errorRows = new Set<number>();
  let skippedDuplicates = 0;

  if (parse.ignoredColumns.length > 0) {
    issues.push({
      level: "warning",
      row: 1,
      message: `Cột không nhận diện nên bị bỏ qua: ${parse.ignoredColumns.join(", ")}.`,
    });
  }

  const fail = (row: number, message: string) => {
    errorRows.add(row);
    issues.push({ level: "error", row, message });
  };
  const warn = (row: number, message: string) => issues.push({ level: "warning", row, message });

  for (const { number: row, values } of parse.rows) {
    const term = (values.term ?? "").trim();
    const meaning = (values.meaning ?? "").trim();

    const certificateForRow = (values.certificate ?? "").trim() || defaults.certificate?.trim() || "";
    const language =
      parseLanguage(values.language) ?? inferLanguageFromCertificate(certificateForRow) ?? defaults.language ?? null;
    if (!language) {
      fail(
        row,
        "Không xác định được ngôn ngữ: thêm cột language (en, ko, ja, zh), ghi tên kỳ thi quen thuộc (IELTS, JLPT, TOPIK, HSK…) hoặc chọn ngôn ngữ mặc định."
      );
      continue;
    }
    const kindRaw = (values.kind ?? "").trim();
    const kind = kindRaw ? parseKind(kindRaw) : (defaults.kind ?? "vocab");
    if (!kind) {
      fail(row, `Loại "${kindRaw}" không hợp lệ (dùng vocab hoặc grammar).`);
      continue;
    }
    const levelForRow = (values.level ?? "").trim() || defaults.level?.trim() || "";
    const topicForRow = (values.topic ?? "").trim() || defaults.topic?.trim() || "";
    let deckTitle = ((values.deck ?? "").trim() || defaults.deck?.trim() || "").trim();
    if (!deckTitle) {
      // Không có tên bộ: đặt tự động từ kỳ thi + cấp độ + chủ đề + loại, ví dụ "JLPT N5 · Ngữ pháp".
      const label = [certificateForRow, levelForRow, topicForRow].filter(Boolean).join(" ");
      deckTitle = label ? `${label} · ${KIND_TITLE[kind]}` : "";
    }
    if (!deckTitle) {
      fail(row, "Thiếu tên bộ (cột deck) và không đủ thông tin kỳ thi/cấp độ để tự đặt tên; hãy nhập tên bộ mặc định.");
      continue;
    }
    if (!term) {
      fail(row, "Thiếu từ hoặc mẫu câu (cột term).");
      continue;
    }
    if (!meaning) {
      fail(row, "Thiếu nghĩa (cột meaning).");
      continue;
    }
    if (term.length > 200 || meaning.length > 600 || deckTitle.length > 100) {
      fail(row, "Nội dung quá dài (từ ≤ 200, nghĩa ≤ 600, tên bộ ≤ 100 ký tự).");
      continue;
    }

    const example = (values.example ?? "").trim();
    const exampleTranslation = (values.example_translation ?? "").trim();
    const note = (values.note ?? "").trim();
    const reading = (values.reading ?? "").trim();

    if (example.length > 600 || note.length > 1000) {
      fail(row, "Câu ví dụ hoặc ghi chú quá dài (ví dụ ≤ 600, ghi chú ≤ 1000 ký tự).");
      continue;
    }

    const check = SCRIPT_CHECK[language];
    if (check && !check.test.test(term)) {
      warn(row, `Từ "${term}" không chứa ${check.label}; hãy kiểm tra lại cột ngôn ngữ.`);
    } else if (language === "en" && CJK_ANY.test(term)) {
      warn(row, `Từ "${term}" chứa chữ Hàn/Nhật/Hán nhưng ngôn ngữ là tiếng Anh; hãy kiểm tra lại cột ngôn ngữ.`);
    }

    if (!example) {
      warn(row, `"${term}" chưa có câu ví dụ nên không có bài điền chỗ trống.`);
    } else {
      if (!exampleTranslation) warn(row, `"${term}" có câu ví dụ nhưng chưa có bản dịch.`);
      if (maskTermInSentence(example, term) === null) {
        warn(row, `Câu ví dụ của "${term}" không chứa đúng từ này nên không che được chỗ trống.`);
      }
    }

    const wrongRaw = [values.wrong1, values.wrong2, values.wrong3].map((v) => (v ?? "").trim()).filter(Boolean);
    const distractors = uniqueList(wrongRaw).filter((d) => normalizeAnswer(d) !== normalizeAnswer(meaning));
    if (distractors.length < wrongRaw.length) {
      warn(row, `"${term}": đáp án nhiễu trùng nhau hoặc trùng đáp án đúng đã bị loại.`);
    }

    const deckId = makeDeckId(language, deckTitle);
    const cardId = makeCardId(language, deckTitle, kind, term);

    const earlier = planned.get(cardId);
    if (earlier) {
      skippedDuplicates += 1;
      warn(
        row,
        `"${term}" trùng với ${parse.unit.toLowerCase()} ${earlier.row} trong cùng bộ nên bị bỏ qua. Nếu là nghĩa khác, hãy phân biệt trong cột term (ví dụ "bank (bờ sông)").`
      );
      continue;
    }

    const altAnswers = uniqueList(splitList(values.alts));
    const tags = uniqueList(splitList(values.tags));
    const card: Card = {
      id: cardId,
      deckId,
      language,
      term,
      meaning,
      phonetic: reading,
      exampleSentence: example,
      exampleTranslation,
      distractors,
      kind,
      source: "import",
      ...(note ? { note } : {}),
      ...(altAnswers.length ? { altAnswers } : {}),
      ...(tags.length ? { tags } : {}),
    };
    planned.set(cardId, { card, row });

    let acc = accumulators.get(deckId);
    if (!acc) {
      const prior = existingDecks.get(deckId);
      acc = {
        deck: {
          id: deckId,
          title: deckTitle,
          language,
          description: prior?.description ?? "",
          cardCount: 0,
          source: "import",
          ...(prior?.certificate ? { certificate: prior.certificate } : {}),
          ...(prior?.level ? { level: prior.level } : {}),
          ...(prior?.topic ? { topic: prior.topic } : {}),
        },
        kinds: new Set(),
        cardIds: [],
      };
      accumulators.set(deckId, acc);
    }
    acc.kinds.add(kind);
    acc.cardIds.push(cardId);

    const certificate = (values.certificate ?? "").trim() || defaults.certificate?.trim();
    const level = (values.level ?? "").trim() || defaults.level?.trim();
    const topic = (values.topic ?? "").trim() || defaults.topic?.trim();
    const description = (values.deck_description ?? "").trim();
    if (certificate) acc.deck.certificate = certificate;
    if (level) acc.deck.level = level;
    if (topic) acc.deck.topic = topic;
    if (description) acc.deck.description = description;
  }

  const summaries: DeckImportSummary[] = [];
  const decks: Deck[] = [];
  const cardsToWrite: Card[] = [];
  let newCards = 0;
  let updatedCards = 0;
  let unchangedCards = 0;

  for (const [deckId, acc] of accumulators) {
    let n = 0;
    let u = 0;
    let same = 0;
    for (const id of acc.cardIds) {
      const entry = planned.get(id) as { card: Card; row: number };
      const prior = existingCards.get(id);
      if (!prior) {
        n += 1;
        cardsToWrite.push(entry.card);
      } else if (sameCardContent(prior, entry.card)) {
        same += 1;
      } else {
        u += 1;
        cardsToWrite.push(entry.card);
      }
    }

    const otherExisting = existing.cards.filter((c) => c.deckId === deckId && !planned.has(c.id)).length;
    acc.deck.cardCount = otherExisting + acc.cardIds.length;
    const deckKind: "vocab" | "grammar" | "mixed" =
      acc.kinds.size > 1 ? "mixed" : ((acc.kinds.values().next().value as ContentKind | undefined) ?? "vocab");
    acc.deck.kind = deckKind;
    if (!acc.deck.description) {
      acc.deck.description = `Nhập từ tệp · ${KIND_WORD[deckKind]}`;
    }
    decks.push(acc.deck);
    summaries.push({
      deckId,
      title: acc.deck.title,
      language: acc.deck.language,
      newCards: n,
      updatedCards: u,
      unchangedCards: same,
    });
    newCards += n;
    updatedCards += u;
    unchangedCards += same;
  }

  return {
    parse,
    decks,
    cards: cardsToWrite,
    summaries,
    issues,
    totals: {
      rows: parse.rows.length,
      newCards,
      updatedCards,
      unchangedCards,
      skippedDuplicates,
      errorRows: errorRows.size,
      warnings: issues.filter((i) => i.level === "warning").length,
    },
  };
}

const KIND_WORD = { vocab: "từ vựng", grammar: "ngữ pháp", mixed: "từ vựng và ngữ pháp" } as const;

// ---------- Xuất CSV

/** Xuất thẻ ra CSV cùng định dạng với tệp nhập, để chỉnh trong Excel/Google Sheets rồi nhập lại. */
export function exportCardsToCsv(decks: readonly Deck[], cards: readonly Card[]): string {
  const deckMap = new Map(decks.map((d) => [d.id, d]));
  const rows: string[][] = [Array.from(CSV_COLUMNS)];
  for (const card of cards) {
    const deck = deckMap.get(card.deckId);
    const wrong = card.distractors;
    rows.push([
      card.language,
      card.kind ?? "vocab",
      deck?.title ?? card.deckId,
      deck?.certificate ?? "",
      deck?.level ?? "",
      deck?.topic ?? "",
      card.term,
      card.phonetic,
      card.meaning,
      card.exampleSentence,
      card.exampleTranslation,
      card.note ?? "",
      wrong[0] ?? "",
      wrong[1] ?? "",
      wrong[2] ?? "",
      (card.altAnswers ?? []).join("|"),
      (card.tags ?? []).join("|"),
    ]);
  }
  // BOM để Excel mở đúng UTF-8 (tiếng Việt, Hàn, Nhật, Trung).
  return "\uFEFF" + toCsv(rows);
}

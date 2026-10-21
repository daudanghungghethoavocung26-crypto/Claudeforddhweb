import { detectDelimiter, parseCsv, toCsv } from "../src/content/csv.ts";
import {
  buildImportPlan,
  exportCardsToCsv,
  makeCardId,
  parseContentText,
  slugify,
} from "../src/content/importer.ts";
import { blankCsv, sampleCsv, sampleJson } from "../src/content/templates.ts";
import { assert } from "./helpers.ts";

console.log("Testing CSV parser, import validation and export round-trip...");

// ---- CSV
assert(JSON.stringify(parseCsv('a,b\n1,"x, y"\n')) === '[["a","b"],["1","x, y"]]', "ô có dấu phẩy trong ngoặc kép");
assert(JSON.stringify(parseCsv('a,b\r\n"1 ""q""","l1\nl2"\r\n')) === '[["a","b"],["1 \\"q\\"","l1\\nl2"]]', 'dấu "" thoát và xuống dòng trong ô');
assert(detectDelimiter("a;b;c\n1;2;3") === ";", "nhận diện dấu chấm phẩy");
assert(detectDelimiter("a\tb\n1\t2") === "\t", "nhận diện tab");
assert(JSON.stringify(parseCsv("\uFEFFa;b\n1;2")) === '[["a","b"],["1","2"]]', "BOM + dấu chấm phẩy");
assert(parseCsv("a,b\n\n,\n1,2").length === 2, "bỏ dòng trống");
assert(toCsv([["a,b", 'c"d']]) === '"a,b","c""d"\r\n', "ghi CSV thoát đúng");

// ---- Tệp mẫu hợp lệ
const empty = { cards: [], decks: [] };
const parsed = parseContentText(sampleCsv());
assert(!parsed.fatal && parsed.rows.length === 20, "tệp CSV mẫu đọc được 20 dòng");
const plan = buildImportPlan(parsed, empty);
assert(plan.totals.errorRows === 0, `tệp mẫu không có dòng lỗi (đang có ${plan.totals.errorRows})`);
assert(plan.totals.newCards === 20 && plan.cards.length === 20, "20 thẻ mới");
assert(plan.decks.length === 9, `9 bộ mẫu (đang có ${plan.decks.length})`);
const ielts = plan.decks.find((d) => d.title === "Mẫu · IELTS học thuật")!;
assert(ielts.certificate === "IELTS" && ielts.level === "Band 6.5" && ielts.cardCount === 2, "bộ giữ chứng chỉ, cấp độ, số thẻ");
const jaGrammar = plan.decks.find((d) => d.title === "Mẫu · JLPT N5 ngữ pháp")!;
assert(jaGrammar.kind === "grammar", "bộ ngữ pháp được gắn loại grammar");
assert(plan.cards.every((c) => c.source === "import"), "thẻ nhập có nguồn import");
const tooFewWarnings = plan.issues.filter((i) => i.message.includes("không che được"));
assert(tooFewWarnings.length === 0, `câu ví dụ trong mẫu đều chứa từ mục tiêu: ${tooFewWarnings.map((i) => i.message).join(" | ")}`);

// ---- JSON
const jsonPlan = buildImportPlan(parseContentText(sampleJson()), empty);
assert(jsonPlan.totals.errorRows === 0 && jsonPlan.totals.newCards === 1, "gói JSON mẫu hợp lệ");
assert(parseContentText('{"format":"khac"}').fatal !== undefined, "JSON sai định dạng bị từ chối");
assert(parseContentText("{khong phai json").fatal !== undefined, "JSON hỏng bị từ chối");

// ---- Tệp trống / thiếu cột
assert(parseContentText("").fatal !== undefined, "tệp trống bị từ chối");
assert(parseContentText("term\nabc\n").fatal !== undefined, "thiếu cột meaning bị từ chối");
assert(parseContentText(blankCsv()).rows.length === 1, "tệp trống mẫu có một dòng hướng dẫn");

// ---- Tiêu đề tiếng Việt, dấu chấm phẩy, giá trị mặc định
const vi = "ngôn ngữ;bộ;từ;nghĩa;ví dụ\nanh;Bộ thử;apple;quả táo;I eat an apple.\nhàn;Bộ thử;사과;quả táo;\n";
const viPlan = buildImportPlan(parseContentText(vi), empty, { certificate: "TOPIK I", level: "Cấp 1" });
assert(viPlan.totals.newCards === 2 && viPlan.decks.length === 2, "nhận tiêu đề tiếng Việt và tên ngôn ngữ tiếng Việt");
assert(viPlan.decks.every((d) => d.certificate === "TOPIK I"), "giá trị mặc định áp cho bộ");

// ---- Lỗi từng dòng
const bad = [
  "language,deck,term,meaning",
  "en,B,hello,xin chào",
  "xx,B,hi,chào",
  "en,B,,thiếu từ",
  "en,B,onlyterm,",
  "en,,nodeck,x",
].join("\n");
const badPlan = buildImportPlan(parseContentText(bad), empty);
assert(badPlan.totals.newCards === 1, "chỉ dòng hợp lệ được nhập");
assert(badPlan.totals.errorRows === 4, `4 dòng lỗi (đang có ${badPlan.totals.errorRows})`);
const rowsWithError = badPlan.issues.filter((i) => i.level === "error").map((i) => i.row).join();
assert(rowsWithError === "3,4,5,6", `báo đúng số dòng (đang là ${rowsWithError})`);

// ---- Cảnh báo
const warn = buildImportPlan(
  parseContentText("language,deck,term,meaning,example,wrong1,wrong2\nja,B,abc,x,Khác hẳn,x,y\nen,B,漢字,y,,,"),
  empty
);
assert(warn.issues.some((i) => i.message.includes("không chứa chữ Nhật")), "cảnh báo từ tiếng Nhật không có chữ Nhật");
assert(warn.issues.some((i) => i.message.includes("chứa chữ Hàn/Nhật/Hán")), "cảnh báo tiếng Anh chứa chữ Hán");
assert(warn.issues.some((i) => i.message.includes("chưa có bản dịch")), "cảnh báo thiếu bản dịch ví dụ");
assert(warn.issues.some((i) => i.message.includes("không che được")), "cảnh báo ví dụ không chứa từ");
assert(warn.issues.some((i) => i.message.includes("trùng nhau hoặc trùng đáp án đúng")), "đáp án nhiễu trùng đáp án đúng bị loại");
assert(warn.cards.find((c) => c.term === "abc")!.distractors.join() === "y", "đáp án nhiễu hợp lệ được giữ");

// ---- Trùng trong cùng bộ
const dup = buildImportPlan(parseContentText("language,deck,term,meaning\nen,B,Bank,ngân hàng\nen,B,bank,bờ sông\nen,C,bank,ngân hàng"), empty);
assert(dup.totals.skippedDuplicates === 1 && dup.cards.length === 2, "trùng trong cùng bộ bị bỏ qua; khác bộ thì giữ");

// ---- Nhập lại cùng tệp: không tạo trùng, giữ tiến độ
const existingFromFirst = { cards: plan.cards, decks: plan.decks };
const again = buildImportPlan(parseContentText(sampleCsv()), existingFromFirst);
assert(again.totals.newCards === 0 && again.totals.updatedCards === 0 && again.totals.unchangedCards === 20, "nhập lại: không thêm, không đổi");
assert(again.cards.length === 0, "nhập lại không ghi thẻ nào");

const edited = sampleCsv().replace("hóa đơn,", "hóa đơn (thanh toán),");
const upd = buildImportPlan(parseContentText(edited), existingFromFirst);
assert(upd.totals.updatedCards === 1 && upd.totals.newCards === 0, "sửa một thẻ → đúng 1 thẻ cập nhật");
assert(upd.cards[0]!.id === plan.cards.find((c) => c.term === "invoice")!.id, "thẻ cập nhật giữ nguyên mã (giữ tiến độ SRS)");

// ---- Mã ổn định
assert(makeCardId("en", "Bộ A", "vocab", "Hello") === makeCardId("en", "Bộ A", "vocab", " hello "), "mã thẻ không phụ thuộc hoa/thường, khoảng trắng");
assert(makeCardId("en", "Bộ A", "vocab", "x") !== makeCardId("en", "Bộ B", "vocab", "x"), "khác bộ thì khác mã");
assert(slugify("Mẫu · Đời sống #1") === "mau-doi-song-1", "slug bỏ dấu tiếng Việt");

// ---- Xuất rồi nhập lại (round-trip)
const exported = exportCardsToCsv(plan.decks, plan.cards);
assert(exported.startsWith("\uFEFF"), "tệp xuất có BOM để Excel mở đúng UTF-8");
const roundTrip = buildImportPlan(parseContentText(exported), existingFromFirst);
assert(roundTrip.totals.unchangedCards === 20 && roundTrip.totals.errorRows === 0, "xuất → nhập lại không làm thay đổi gì");

// ---- Giới hạn
const huge = "language,deck,term,meaning\n" + Array.from({ length: 5001 }, (_, i) => `en,B,w${i},m${i}`).join("\n");
assert(parseContentText(huge).fatal !== undefined, "vượt 5000 dòng bị từ chối");

console.log("Import tests passed!");

// ---- Tệp không có cột language/deck (ví dụ tệp "exam, level, type")
const noLang = [
  "term,meaning,exam,level,type",
  "Analyze,Phân tích,IELTS,Band 6.5,Vocabulary",
  "会う,gặp,JLPT,N5,Vocabulary",
  "〜たい,muốn,JLPT,N5,Grammar",
  "물,nước,TOPIK,I,Vocabulary",
  "你好,xin chào,HSK,1-2,Vocabulary",
  "x,không rõ kỳ thi,Kỳ thi lạ,A,Vocabulary",
].join("\n");
const inferred = buildImportPlan(parseContentText(noLang), { cards: [], decks: [] });
assert(inferred.totals.newCards === 5 && inferred.totals.errorRows === 1, "suy ngôn ngữ từ kỳ thi; kỳ thi lạ báo lỗi rõ ràng");
const titles = inferred.decks.map((d) => `${d.language}:${d.title}`).sort().join(" | ");
assert(
  titles === "en:IELTS Band 6.5 · Từ vựng | ja:JLPT N5 · Ngữ pháp | ja:JLPT N5 · Từ vựng | ko:TOPIK I · Từ vựng | zh:HSK 1-2 · Từ vựng",
  `tên bộ tự đặt từ kỳ thi + cấp độ + loại (đang là: ${titles})`
);
assert(inferred.decks.find((d) => d.language === "ja" && d.kind === "grammar") !== undefined, "cột type=Grammar thành loại ngữ pháp");
assert(buildImportPlan(parseContentText(noLang), { cards: [], decks: [] }, { language: "en" }).totals.errorRows === 0, "có ngôn ngữ mặc định thì kỳ thi lạ vẫn nhập được");
console.log("Import inference tests passed!");

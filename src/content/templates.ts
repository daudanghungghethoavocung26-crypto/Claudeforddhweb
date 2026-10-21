import { CSV_COLUMNS } from "./importer.ts";
import { toCsv } from "./csv.ts";

/**
 * Tệp mẫu để người soạn nội dung xem đúng định dạng.
 * Các dòng mẫu chỉ minh họa cách điền, ngắn và có chủ đích đơn giản; người soạn/giáo viên
 * cần tự rà soát nội dung trước khi dùng để ôn thi thật. Đây không phải đề thi hay bộ từ chính thức.
 */

const H = Array.from(CSV_COLUMNS);

/** [language, kind, deck, certificate, level, topic, term, reading, meaning, example, example_translation, note, wrong1, wrong2, wrong3, alts, tags] */
type Row = [string, string, string, string, string, string, string, string, string, string, string, string, string, string, string, string, string];

const SAMPLE_ROWS: Row[] = [
  // Tiếng Anh · TOEIC · từ vựng
  ["en", "vocab", "Mẫu · TOEIC văn phòng", "TOEIC", "600-750", "Công việc & văn phòng", "invoice", "/ˈɪnvɔɪs/", "hóa đơn", "Please send the invoice by Friday.", "Vui lòng gửi hóa đơn trước thứ Sáu.", "", "biên bản họp", "hợp đồng lao động", "báo giá", "", "toeic|office"],
  ["en", "vocab", "Mẫu · TOEIC văn phòng", "TOEIC", "600-750", "Công việc & văn phòng", "agenda", "/əˈdʒendə/", "chương trình làm việc của cuộc họp", "The agenda for today's meeting is short.", "Chương trình cuộc họp hôm nay rất ngắn.", "", "biên bản họp", "thực đơn", "lịch bay", "", "toeic|meeting"],
  ["en", "vocab", "Mẫu · TOEIC văn phòng", "TOEIC", "600-750", "Công việc & văn phòng", "reimburse", "/ˌriːɪmˈbɜːrs/", "hoàn trả (chi phí)", "The company will reimburse your travel costs.", "Công ty sẽ hoàn trả chi phí đi lại của bạn.", "", "tăng lương", "thanh lý", "trì hoãn", "", "toeic|finance"],
  // Tiếng Anh · IELTS · từ vựng
  ["en", "vocab", "Mẫu · IELTS học thuật", "IELTS", "Band 6.5", "Học thuật", "mitigate", "/ˈmɪtɪɡeɪt/", "giảm nhẹ, làm dịu bớt", "Governments should mitigate the effects of climate change.", "Chính phủ nên giảm nhẹ tác động của biến đổi khí hậu.", "", "làm trầm trọng thêm", "bỏ qua", "dự đoán", "", "ielts|writing"],
  ["en", "vocab", "Mẫu · IELTS học thuật", "IELTS", "Band 6.5", "Học thuật", "substantial", "/səbˈstænʃl/", "đáng kể, lớn", "There was a substantial increase in sales.", "Doanh số đã tăng đáng kể.", "", "không đáng kể", "tạm thời", "bất ngờ", "", "ielts|writing"],
  // Tiếng Anh · ngữ pháp
  ["en", "grammar", "Mẫu · Ngữ pháp tiếng Anh", "CEFR", "B1", "Ngữ pháp cơ bản", "have been", "", "hiện tại hoàn thành tiếp diễn: việc bắt đầu trong quá khứ và còn kéo dài", "I have been learning English for two years.", "Tôi đã học tiếng Anh được hai năm rồi.", "Cấu trúc: have/has been + V-ing. Thường đi với for/since.", "việc đã kết thúc hẳn trong quá khứ", "việc sẽ xảy ra ngày mai", "thói quen hằng ngày", "has been", "grammar"],
  ["en", "grammar", "Mẫu · Ngữ pháp tiếng Anh", "CEFR", "B1", "Ngữ pháp cơ bản", "would", "", "câu điều kiện loại 2: giả định không có thật ở hiện tại", "If I had more time, I would travel more.", "Nếu tôi có nhiều thời gian hơn, tôi sẽ đi du lịch nhiều hơn.", "Cấu trúc: If + quá khứ đơn, S + would + V.", "việc chắc chắn xảy ra", "việc đã xảy ra trong quá khứ", "một lời mời lịch sự", "", "grammar"],
  // Tiếng Nhật · JLPT N5
  ["ja", "vocab", "Mẫu · JLPT N5 đời sống", "JLPT", "N5", "Giao tiếp hằng ngày", "水", "みず", "nước", "水を飲みます。", "Tôi uống nước.", "", "lửa", "núi", "cây", "", "jlpt|n5"],
  ["ja", "vocab", "Mẫu · JLPT N5 đời sống", "JLPT", "N5", "Giao tiếp hằng ngày", "学校", "がっこう", "trường học", "学校へ行きます。", "Tôi đến trường.", "", "bệnh viện", "nhà ga", "thư viện", "", "jlpt|n5"],
  ["ja", "vocab", "Mẫu · JLPT N5 đời sống", "JLPT", "N5", "Giao tiếp hằng ngày", "友達", "ともだち", "bạn bè", "友達に会います。", "Tôi gặp bạn.", "", "gia đình", "giáo viên", "hàng xóm", "", "jlpt|n5"],
  ["ja", "grammar", "Mẫu · JLPT N5 ngữ pháp", "JLPT", "N5", "Ngữ pháp cơ bản", "〜たいです", "", "muốn làm gì đó (người nói)", "水が飲みたいです。", "Tôi muốn uống nước.", "Động từ bỏ ます + たいです. Diễn tả mong muốn của người nói.", "đã làm xong việc gì", "không được làm gì", "đang làm gì", "たいです", "jlpt|n5|grammar"],
  ["ja", "grammar", "Mẫu · JLPT N5 ngữ pháp", "JLPT", "N5", "Ngữ pháp cơ bản", "〜ませんか", "", "mời, rủ ai cùng làm gì (lịch sự)", "一緒に食べませんか。", "Cùng ăn với tôi nhé?", "Động từ bỏ ます + ませんか.", "phủ định thông thường", "yêu cầu bắt buộc", "hỏi quá khứ", "ませんか", "jlpt|n5|grammar"],
  // Tiếng Hàn · TOPIK I
  ["ko", "vocab", "Mẫu · TOPIK I cơ bản", "TOPIK I", "Cấp 1", "Giao tiếp hằng ngày", "물", "mul", "nước", "물을 마셔요.", "Tôi uống nước.", "", "lửa", "cơm", "sữa chua", "", "topik|cap1"],
  ["ko", "vocab", "Mẫu · TOPIK I cơ bản", "TOPIK I", "Cấp 1", "Giao tiếp hằng ngày", "학교", "hakgyo", "trường học", "학교에 가요.", "Tôi đến trường.", "", "bệnh viện", "nhà hàng", "công ty", "", "topik|cap1"],
  ["ko", "vocab", "Mẫu · TOPIK I cơ bản", "TOPIK I", "Cấp 1", "Giao tiếp hằng ngày", "친구", "chingu", "bạn bè", "친구를 만나요.", "Tôi gặp bạn.", "", "gia đình", "thầy giáo", "hàng xóm", "", "topik|cap1"],
  ["ko", "grammar", "Mẫu · TOPIK I ngữ pháp", "TOPIK I", "Cấp 1", "Ngữ pháp cơ bản", "-고 싶어요", "", "muốn làm gì đó", "저는 커피를 마시고 싶어요.", "Tôi muốn uống cà phê.", "Động từ (bỏ 다) + 고 싶다. Diễn tả mong muốn của người nói.", "đã làm xong việc gì", "không được làm gì", "đang làm gì", "", "topik|grammar"],
  // Tiếng Trung · HSK
  ["zh", "vocab", "Mẫu · HSK 1 cơ bản", "HSK", "HSK 1", "Giao tiếp hằng ngày", "你好", "nǐ hǎo", "xin chào", "你好，我叫小明。", "Xin chào, tôi tên là Tiểu Minh.", "", "tạm biệt", "cảm ơn", "xin lỗi", "", "hsk1"],
  ["zh", "vocab", "Mẫu · HSK 1 cơ bản", "HSK", "HSK 1", "Giao tiếp hằng ngày", "谢谢", "xièxie", "cảm ơn", "谢谢你的帮助。", "Cảm ơn sự giúp đỡ của bạn.", "", "xin chào", "không có gì", "xin lỗi", "", "hsk1"],
  ["zh", "vocab", "Mẫu · HSK 1 cơ bản", "HSK", "HSK 1", "Giao tiếp hằng ngày", "学生", "xuésheng", "học sinh, sinh viên", "我是学生。", "Tôi là học sinh.", "", "giáo viên", "bác sĩ", "nhân viên", "", "hsk1"],
  ["zh", "grammar", "Mẫu · HSK ngữ pháp", "HSK", "HSK 3", "Ngữ pháp cơ bản", "把", "bǎ", "câu chữ 把: đưa tân ngữ lên trước động từ để nhấn mạnh việc xử lý nó", "我把书放在桌子上。", "Tôi đặt quyển sách lên bàn.", "Cấu trúc: S + 把 + O + V + thành phần khác (vị trí, kết quả...).", "câu phủ định đơn giản", "câu hỏi lựa chọn", "so sánh hơn", "", "hsk3|grammar"],
];

/** Tệp CSV mẫu đầy đủ các ngôn ngữ, loại nội dung và chứng chỉ. */
export function sampleCsv(): string {
  return "\uFEFF" + toCsv([H, ...SAMPLE_ROWS]);
}

/** Tệp CSV trống chỉ có dòng tiêu đề và một dòng hướng dẫn điền. */
export function blankCsv(): string {
  const hint: Row = ["en", "vocab", "Tên bộ của bạn", "IELTS", "Band 6.5", "Học thuật", "từ hoặc mẫu câu", "phiên âm/cách đọc", "nghĩa tiếng Việt", "câu ví dụ có chứa từ", "dịch câu ví dụ", "ghi chú (tùy chọn)", "đáp án sai 1", "đáp án sai 2", "đáp án sai 3", "đáp án phụ 1|đáp án phụ 2", "thẻ 1|thẻ 2"];
  return "\uFEFF" + toCsv([H, hint]);
}

/** Gói JSON mẫu (nhiều thẻ trong một bộ, các trường bộ chỉ khai báo một lần). */
export function sampleJson(): string {
  const pack = {
    format: "mr-dau-content-pack",
    version: 1,
    decks: [
      {
        title: "Mẫu · JSON TOEIC",
        language: "en",
        kind: "vocab",
        certificate: "TOEIC",
        level: "600-750",
        topic: "Công việc & văn phòng",
        description: "Ví dụ gói JSON: khai báo bộ một lần, liệt kê các thẻ bên trong.",
        cards: [
          {
            term: "invoice",
            reading: "/ˈɪnvɔɪs/",
            meaning: "hóa đơn",
            example: "Please send the invoice by Friday.",
            exampleTranslation: "Vui lòng gửi hóa đơn trước thứ Sáu.",
            wrong: ["biên bản họp", "hợp đồng lao động", "báo giá"],
            tags: ["toeic", "office"],
          },
        ],
      },
    ],
  };
  return JSON.stringify(pack, null, 2);
}

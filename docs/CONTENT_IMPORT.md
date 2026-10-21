# Nhập nội dung (từ vựng & ngữ pháp)

Tab **Nội dung** cho phép nhập bộ thẻ từ tệp CSV hoặc gói JSON. Mọi thứ xử lý trên thiết bị, không gửi đi đâu.

## Quy trình
1. Tải **CSV trống** hoặc **CSV mẫu** ở tab Nội dung, mở bằng Excel / Google Sheets.
2. Điền nội dung, lưu thành **CSV UTF-8** (Excel: "CSV UTF-8 (Comma delimited)"). Dấu `,`, `;` hoặc Tab đều được nhận.
3. Chọn tệp (hoặc dán nội dung) → **Kiểm tra & xem trước** → **Nhập**.

Dòng lỗi bị bỏ qua kèm lý do và số dòng; các dòng hợp lệ vẫn nhập. Giới hạn: 5.000 dòng hoặc 5 MB mỗi lần.

## Cột
| Cột | Bắt buộc | Ý nghĩa |
|---|---|---|
| `term` | Có | Từ hoặc mẫu ngữ pháp |
| `meaning` | Có | Nghĩa tiếng Việt (ngữ pháp: giải thích ngắn) |
| `language` | Có* | `en`, `ko`, `ja`, `zh` (hoặc "tiếng Anh", "tiếng Hàn"…). *Có thể chọn mặc định trên giao diện |
| `deck` | Có* | Tên bộ; các dòng cùng tên gom thành một bộ. *Có thể nhập tên bộ mặc định |
| `kind` | Không | `vocab` (mặc định) hoặc `grammar` |
| `certificate`, `level`, `topic` | Không | Chứng chỉ (JLPT, HSK, TOPIK I/II, IELTS, TOEIC, CEFR…), cấp độ (N4, HSK 3, Band 6.5…), chủ đề. Nhập tự do; giao diện chỉ gợi ý |
| `reading` | Không | IPA / pinyin / kana / romaja. Với zh và ja, người học được phép gõ phiên âm thay chữ gốc |
| `example`, `example_translation` | Không | Câu ví dụ **chứa nguyên văn `term`** (để tạo bài điền chỗ trống) và bản dịch |
| `note` | Không | Ghi chú, cấu trúc, lưu ý |
| `wrong1`–`wrong3` | Không | Đáp án sai cho bài trắc nghiệm; thiếu thì bù từ thẻ khác cùng ngôn ngữ và cùng loại |
| `alts`, `tags` | Không | Đáp án chấp nhận thêm; nhãn. Nhiều giá trị ngăn cách bằng `|` |

**Không có cột `language` hoặc `deck`?** Vẫn nhập được: ngôn ngữ được suy ra từ cột kỳ thi (`certificate` hoặc `exam`: IELTS/TOEIC/TOEFL/CEFR → en, JLPT → ja, TOPIK → ko, HSK/HSKK/TOCFL → zh), và tên bộ tự đặt dạng "JLPT N5 · Ngữ pháp" từ kỳ thi + cấp độ + loại. Cột `type` được hiểu như `kind` ("Vocabulary", "Grammar", "Từ vựng", "Ngữ pháp").

Tiêu đề cột tiếng Việt (`từ`, `nghĩa`, `ví dụ`, `chủ đề`, `cấp độ`, `chứng chỉ`, `bộ`, `ngôn ngữ`…) cũng được nhận.

### Mẹo cho ngữ pháp
Mẫu có biến thể được hiểu tự nhiên: `-아서/어서` chấp nhận gõ `아서` hoặc `어서`; `-(으)세요` chấp nhận `세요` hoặc `으세요`; mẫu có chỗ trống như `因为……所以……` che cả hai đoạn trong câu ví dụ.
Dùng phần xuất hiện nguyên văn trong câu ví dụ làm `term` (ví dụ `〜たいです` với câu `水が飲みたいです。`), để bài điền chỗ trống che đúng chỗ. Dấu `~`, `〜`, `-` ở đầu/cuối mẫu được bỏ qua khi che và khi so sánh.

## Quy tắc trùng và cập nhật
- Mã thẻ sinh ổn định từ (ngôn ngữ, tên bộ, loại, từ đã chuẩn hóa). Nhập lại cùng tệp **không tạo thẻ trùng**; thẻ có nội dung đổi sẽ được cập nhật tại chỗ và **giữ nguyên lịch ôn/tiến độ**.
- Hai dòng cùng `term` trong cùng bộ: dòng sau bị bỏ qua. Nếu là nghĩa khác, phân biệt ngay trong `term` (ví dụ `bank (bờ sông)`).
- Đổi **tên bộ** hoặc **ngôn ngữ** sẽ tạo thẻ mới (mã đổi), thẻ cũ vẫn còn cho tới khi bạn xóa bộ.

## Gói JSON
```json
{
  "format": "mr-dau-content-pack",
  "version": 1,
  "decks": [
    { "title": "…", "language": "en", "kind": "vocab", "certificate": "TOEIC", "level": "600-750",
      "topic": "…", "description": "…",
      "cards": [ { "term": "…", "reading": "…", "meaning": "…", "example": "…",
                   "exampleTranslation": "…", "note": "…", "wrong": ["…","…","…"],
                   "alts": ["…"], "tags": ["…"] } ] }
  ]
}
```

## Xuất và xóa
Mỗi bộ đã nhập có nút **Xuất CSV** (cùng định dạng, mở lại trong Excel rồi nhập lại) và **Xóa bộ**. Xóa bộ xóa luôn lịch ôn và lịch sử của các thẻ đó; ứng dụng tự tải bản sao lưu trước. Bộ có sẵn không xóa được.

## Về chất lượng nội dung
Tệp mẫu chỉ minh họa cách điền, không phải bộ từ hay đề thi chính thức. Nội dung ôn thi thật cần giáo viên hoặc biên tập viên rà soát (nghĩa, phiên âm, cấp độ, câu ví dụ) trước khi đưa cho người học.

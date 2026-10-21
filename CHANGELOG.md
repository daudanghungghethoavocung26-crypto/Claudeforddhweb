# Changelog

## 1.3.1 — 2026-10-21

- Nhập CSV không cần cột `language`/`deck`: suy ngôn ngữ từ kỳ thi, tự đặt tên bộ; nhận cột `exam` và `type`.
- Mẫu ngữ pháp có biến thể (`/`, `(으)`, `……`) được che chỗ trống và chấp nhận đáp án đúng cách.

## 1.3.0 — 2026-10-21

**Sửa lỗi lõi**
- Lịch ôn chấm theo số lỗi thật của từng thẻ: nhớ ngay / còn khó / cần học lại (trước đây chỉ có "đúng", nên chỉ số ôn tập luôn 100%).
- Chống ghi trùng: mã biên nhận xác định theo (phiên, thẻ) và kiểm tra trong giao dịch; khóa gửi ở màn gõ lại.
- Ngày hẹn ôn theo lịch địa phương (không còn lệch ngày UTC ở UTC+7).
- Chọn thẻ cho phiên theo lịch ôn (từ mới → đến hạn → sắp đến hạn) thay vì luôn lấy N thẻ đầu của bộ; phiên ôn gồm thẻ của mọi bộ.
- Đáp án trắc nghiệm xáo trộn thật, tự bù đáp án nhiễu từ thẻ cùng ngôn ngữ khi thẻ khai báo thiếu.
- Ôn tập bắt đầu bằng gọi nhớ (không hiện đáp án trước), có nút "Không nhớ — xem đáp án".
- Gõ lại: chuẩn hóa NFKC, bỏ dấu câu toàn góc; chấp nhận pinyin/kana cho tiếng Trung/Nhật; bài điền chỗ trống từ câu ví dụ.
- Sửa lỗi bấm "Bắt đầu phiên học" không vào màn học ngay.
- Sao lưu có kèm phiên học; bản chụp trước khi khôi phục/đặt lại được tự tải về máy; bỏ hàm băm dự phòng giả SHA-256.
- Đồng bộ nội dung đóng gói sẵn theo mã ổn định (bản mới thêm từ thì người dùng cũ cũng nhận được, không đụng tiến độ).
- Cảnh báo khi trình duyệt không lưu bền được dữ liệu (chế độ riêng tư).
- Service worker precache đủ JS/CSS đã băm tên, tên cache theo mã băm nội dung; thêm icon PNG, CSP và Cache-Control trong `_headers`.

**Tính năng mới**
- Tab "Nội dung": nhập từ vựng và ngữ pháp từ CSV/JSON theo ngôn ngữ, loại, chủ đề, cấp độ, chứng chỉ; xem trước, báo lỗi theo dòng, nhập lại không tạo trùng; xuất CSV; xóa bộ đã nhập.
- Lọc theo chứng chỉ, cấp độ, loại ở Trang chủ và Kho từ; thẻ ngữ pháp có ghi chú.

**Giao diện**
- Làm mới toàn bộ: nền gradient, thẻ kính, màu nhấn theo ngôn ngữ, tiến độ từng bộ, hoạt ảnh nhẹ (tôn trọng giảm chuyển động).

Schema thay đổi theo hướng cộng thêm (trường tùy chọn, `outcome` thêm "hard"); sao lưu cũ vẫn khôi phục được.

## 1.2.0 — 2026-10-19

- Thêm lựa chọn phiên học 3/6/10 từ ngay trên trang Hôm nay.
- Bộ từ và phiên học thực tế dùng cùng giới hạn đã chọn; mặc định vẫn là 6 từ.
- Bổ sung trạng thái chọn rõ ràng, hỗ trợ bàn phím và bố cục gọn trên màn hình nhỏ.
- Giữ nguyên schema, kho lưu, lịch ôn và định dạng sao lưu.
- Chưa nghiệm thu trên trình duyệt thật do môi trường hiện tại không hoàn tất cài dependencies.

## 1.1.0 — 2026-10-19

- Chuyển sang thanh điều hướng ngang và tông xanh đen/xanh lá theo ảnh tham khảo.
- Cập nhật trang bắt đầu học, bố cục đáp án và màn kết quả có lịch ôn thực.
- Thêm chế độ tập trung và khóa ngôn ngữ theo phiên để tránh nhầm lẫn.
- Giữ nguyên domain, storage, schema, catalog và hợp đồng tích hợp.
- Có hướng dẫn cập nhật từ v1.0; kiểm thử trình duyệt/thiết bị thật còn chờ nghiệm thu.

## 1.0.0 — 2026-10-19

- Tạo nền React/TypeScript với domain học tách khỏi UI và storage.
- Phiên 6 từ, nhận diện/gọi nhớ, luyện lại từ sai, tạm dừng và tiếp tục.
- Lịch ôn SM-2-inspired, biên nhận duy nhất mỗi session/card, chống lệnh cũ.
- IndexedDB transaction, backup có checksum/schema và bản trước khôi phục.
- 30 từ có ngữ cảnh, 5 bộ, 4 ngôn ngữ.
- Giao diện tối responsive, PWA build, CI và tài liệu nghiệm thu.
- Auth, cloud sync, AI và community chưa kết nối; dữ liệu cũ chưa migration.

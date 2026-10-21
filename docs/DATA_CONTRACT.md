# Quy tắc dữ liệu

- **Mã ổn định.** Mã thẻ/bộ không đổi giữa các bản. Nội dung đóng gói: `catalog.json`. Nội dung nhập: `imp-<ngôn ngữ>-<slug bộ>-<băm 8 hex>`, bộ: `imp-deck-<ngôn ngữ>-<slug>`.
- **Chỉ cộng thêm.** Trường mới phải tùy chọn; bản sao lưu cũ phải còn khôi phục được. v1.3 thêm: `Card.kind|note|altAnswers|tags|source`, `Deck.kind|certificate|level|topic|source`, `ReviewReceipt.outcome = "hard"`, `LearningSession.mode|cardMistakes`.
- **Một biên nhận cho mỗi (phiên, thẻ).** Không ghi lại khi đã có.
- **Ngày ôn** (`nextReviewDate`) là `YYYY-MM-DD` theo lịch địa phương của thiết bị.
- **Không số liệu giả.** Chỉ số hiển thị phải tính từ biên nhận thật; không đủ dữ liệu thì hiện "chưa đủ dữ liệu".
- **Xóa dữ liệu** chỉ do người dùng chủ động, có xác nhận và có bản sao lưu tự tải về trước. Chỉ bộ do người dùng nhập mới xóa được.
- **Sao lưu** gồm bộ, thẻ, lịch ôn, biên nhận, phiên; kèm SHA-256 của `data`.

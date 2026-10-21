# Ghi chú nâng cấp — HDD Học Ngoại Ngữ

## Phạm vi thay đổi

Bản này chỉ chỉnh các phần nhỏ, có mục tiêu rõ ràng; không hợp nhất hai kiến trúc thành một ứng dụng vì hai repository có mô hình dữ liệu, lưu trữ và tích hợp khác nhau.

### UX / Foundation
- Người học chọn phiên 3, 6 hoặc 10 từ ngay ở trang Hôm nay.
- Mặc định là 6 từ để giữ phiên ngắn; lựa chọn mới được áp dụng cho phiên bắt đầu tiếp theo.
- Bộ từ hiển thị số lượng phù hợp với lựa chọn; nút có trạng thái `aria-pressed`.
- Giữ nguyên domain, schema, IndexedDB, lịch ôn và backup.

### Hungaistudio
- Chỉ số trước đây tự ép giá trị vào khoảng 70–99%, có thể khiến người học tưởng rằng hệ thống đo được khả năng nhớ dù chưa có lịch sử ôn.
- Chuyển sang chỉ số ước tính từ lịch sử ôn (lượt lặp lại và số lần quên), không ép mức tối thiểu giả tạo.
- Khi chưa có dữ liệu phù hợp, hiển thị “Chưa có dữ liệu” thay vì một tỷ lệ mặc định.
- Đổi nhãn trên các màn hình thành “Chỉ số ôn tập” / “Chỉ số ôn tập ước tính”, kèm chú thích đây không phải phép đo trực tiếp xác suất nhớ.
- Bổ sung `aria-current="page"` cho tab điều hướng đang chọn.

## Những việc cố ý chưa làm
- Không chép đè mã ứng dụng giữa hai repository.
- Không đổi ID, schema hoặc dữ liệu người học.
- Không bật AI, cloud sync hoặc API trả phí mới.
- Không coi bộ đếm chuỗi ngày, XP hoặc chỉ số ước tính là bằng chứng đầy đủ về năng lực ngôn ngữ.

## Kiểm thử và giới hạn
- Đã rà soát các điểm gọi hàm chỉ số ôn tập và cập nhật cách hiển thị null.
- Đã thêm unit test cho trường hợp chưa có lịch sử ôn và trường hợp có lịch sử ôn.
- Môi trường hiện tại không hoàn tất `npm ci` do tiến trình cài đặt bị treo/timeout; vì vậy chưa thể tuyên bố lint, typecheck, test suite hoặc production build đã thành công.
- Cần chạy `npm ci` rồi `npm run check` trong môi trường có thể tải dependencies trước khi deploy.
- Cần kiểm thử thủ công desktop/mobile, nhất là thao tác bàn phím, phiên học đang dang dở và dữ liệu sao lưu.

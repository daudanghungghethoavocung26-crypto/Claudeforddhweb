# Cập nhật giao diện v1.1 — thanh ngang, xanh đen và xanh lá

Bản này áp dụng lên **Mr. Đậu Language Foundation v1.0** đã chạy ở `http://localhost:3000`. Đây không phải gói thay thế trực tiếp cho repository web cũ `hddhocngoaingu` hoặc `hungaistudio-main`.

## Áp dụng vào repo Foundation đang có

1. Trong GitHub Desktop, commit những thay đổi anh đang muốn giữ. Tạo branch mới, gợi ý `ui/dark-horizontal-v1-1`.
2. Trên web hiện tại vào **Dữ liệu → Tải bản sao lưu** để giữ một bản riêng trước khi cập nhật.
3. Dừng dev server bằng `Ctrl+C` trong cửa sổ terminal.
4. Giải nén gói v1.1. Chép **nội dung bên trong** thư mục `mr-dau-foundation` vào thư mục repo đang dùng, ví dụ `C:\GitHub\mr-dau-language-foundation`. Đồng ý thay các file cùng tên. Không tạo thêm một thư mục lồng vào repo. ZIP không chứa `.git`, `node_modules`, `dist` hay `.env`.
5. Mở terminal ở gốc repo, chạy:

```powershell
npm.cmd run check
npm.cmd run dev
```

Nếu chưa có `node_modules`, chạy `npm.cmd ci` trước. Bản này không đổi danh sách phụ thuộc so với Foundation v1.0; số phiên bản gói được tăng lên 1.1.0.

6. Mở lại **đúng `http://localhost:3000`**, tải lại trang. Dữ liệu IndexedDB giữ cùng tên, cùng schema và cùng origin; cập nhật này không gọi reset hoặc nhập lại dữ liệu mẫu.
7. Xem trang chủ, bắt đầu một phiên học, thử nút **Tập trung**, tạm dừng và tiếp tục. Kiểm tra lịch ôn và backup vẫn còn.
8. Xem diff trong GitHub Desktop; commit gợi ý: `ui: restore dark horizontal learning interface`.

Nếu anh đã chỉnh mã nguồn sau bản v1.0 và có xung đột, đọc diff/giữ commit trước khi chép. Gói được làm từ bản Foundation v1.0 đã bàn giao, chưa đọc những thay đổi chỉ có trên máy anh.

## Những gì thay đổi

- Bỏ bố cục thanh bên; dùng header thương hiệu/ngôn ngữ và hàng menu ngang.
- Nền xanh đen, thẻ xanh navy, điểm nhấn xanh lá như ảnh tham khảo.
- Trang Học & ôn có thẻ bắt đầu/tiếp tục, kế hoạch hôm nay và bộ từ để chọn.
- Khung bài học căn giữa, phân cấp tiêu đề/câu hỏi/đáp án rõ hơn; nút nhận diện hai cột desktop, một cột trên điện thoại.
- Chế độ Tập trung thu gọn menu khi đang học, có nút thoát; không thay đổi phiên học.
- Ngôn ngữ hiển thị trong phiên được lấy từ thẻ thực tế; khóa dropdown ở trang học để tránh hiểu nhầm phiên bị đổi ngôn ngữ.
- Màn hoàn thành hiển thị số từ/lượt cần thử lại/ngày ôn từ dữ liệu thật, có danh sách từ vừa luyện và nút Xem lịch ôn.
- Không thêm thanh XP/level/streak, PRO hoặc đăng nhập/cloud giả. Những tích hợp chưa nối vẫn được ghi đúng trạng thái.

Lõi `src/domain`, `src/storage`, `src/data`, `src/integrations` được giữ nguyên từng byte so với gói Foundation v1.0. Thông tin kiểm tra v1.1 xem ở `docs/UI_REFRESH_V1_1.md`.

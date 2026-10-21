# Bắt đầu bằng GitHub Desktop trên Windows

## 1. Tạo một repository mới để hành trình mới có mốc rõ ràng

1. Giải nén ZIP. Tìm thư mục `mr-dau-foundation` chứa `package.json` và tài liệu này.
2. Trong GitHub Desktop: **File → New repository**.
3. Đặt tên gợi ý `mr-dau-language-foundation`, chọn thư mục lưu trên máy. Không cần chọn template `.gitignore` vì gói đã có.
4. **Repository → Show in Explorer**. Chép **toàn bộ nội dung bên trong** `mr-dau-foundation` vào thư mục repository vừa tạo. Tránh tạo lồng `repo/mr-dau-foundation/package.json`; `package.json` cần ở ngay gốc repo.
5. Trong Explorer bật **View → Show → Hidden items** để kiểm tra `.github`, `.gitignore`, `.gitattributes`, `.nvmrc` đã được chép. Không chép thư mục `.git` từ nơi khác; ZIP không chứa `.git`.
6. Đọc diff trong GitHub Desktop. Cài Node.js 24 LTS từ https://nodejs.org nếu máy chưa có. Mở lại terminal sau khi cài.
7. **Repository → Open in Terminal**, chạy:

```powershell
node --version
npm ci
npm run check
npm run dev
```

8. Truy cập `http://localhost:3000`. Học thử bộ “Những điều mỗi ngày”. Thử sai, tạm dừng, F5 và tiếp tục.
9. Trở lại GitHub Desktop, nhập Summary: `chore: establish Mr Dau Language foundation v1`. Bấm **Commit to main**.
10. Chọn **Publish repository**; giữ **Keep this code private** nếu chỉ dùng cá nhân. Sau khi publish, mở tab **Actions** trên GitHub để xem `Foundation quality gate`.

Nếu đã tạo repository mới trên GitHub rồi: clone bằng GitHub Desktop, sau đó làm từ bước chép nội dung. Không chép gói này đè lên repo web cũ để tạo “bản mới”; web cũ có dữ liệu và cấu hình khác. Hai repo tách riêng giúp quay lại bất kỳ lúc nào.

Nếu máy báo `npm.ps1 cannot be loaded`, dùng `npm.cmd` thay `npm` trong các lệnh. Không có thao tác buộc xóa dữ liệu hay đổi chính sách PowerShell trong hướng dẫn này.

## 2. Kiểm tra bản build và ngoại tuyến

Dừng dev bằng `Ctrl+C`, sau đó:

```powershell
npm run build
npm run preview
```

Mở `http://localhost:3000`. Ở lần đầu cần mạng/ứng dụng phục vụ bình thường để service worker cài xong; đóng rồi mở lại tab. Sau đó có thể thử Offline trong DevTools và tải lại. Xem checklist ở `docs/ACCEPTANCE.md`.

**Lưu ý:** localhost:3000 và localhost:3000 lưu hai kho khác nhau. Nếu muốn dùng tiến độ ở bản preview, tải JSON ở trang **Dữ liệu** của bản dev, rồi chọn tệp khôi phục ở bản preview.

Để thử từ điện thoại trên cùng Wi-Fi:

```powershell
npm run dev -- --host 0.0.0.0
```

Dùng địa chỉ Network do Vite hiển thị và chỉ cho phép qua firewall trên mạng riêng tin cậy. HTTP qua địa chỉ LAN chỉ phục vụ xem giao diện; PWA/service worker và một số API như UUID/crypto có thể yêu cầu HTTPS. Nghiệm thu đầy đủ điện thoại cần một preview HTTPS riêng.

## 3. Cách làm việc tiếp theo

Sau mốc đầu tiên, tạo branch `feature/foundation-acceptance` để chỉnh theo kết quả nghiệm thu. Mỗi PR chỉ giải quyết một nhóm việc có bằng chứng, chạy `npm run check` trước khi merge. Danh sách chặng và điều kiện chuyển chặng ở `docs/ROADMAP.md`.

Đề bài gợi ý để tiếp tục cùng trợ lý:

> Làm việc từ repository Mr. Đậu Language Foundation. Đọc README, AGENTS.md và docs/VERIFICATION.md trước. Tiếp tục chặng 1 trong ROADMAP: kiểm thử trình duyệt và thiết bị thật theo ACCEPTANCE, ghi bằng chứng, sửa lỗi đã tái hiện. Giữ ID thẻ, dữ liệu và máy trạng thái học; chưa thêm tài khoản/AI hoặc triển khai production. Chạy npm run check và bàn giao diff cùng kết quả thật.

## 4. Những thứ không cần chuẩn bị lúc này

Không cần tạo Firebase/Supabase mới, không cần Gemini key, không cần đăng nhập Wrangler. Bản nền chạy ngay bằng Node/npm. Gói có cấu hình tĩnh tham khảo cho Cloudflare, nhưng không tự deploy hoặc nối dịch vụ khi chạy các lệnh trên.

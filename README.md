# Mr. Đậu Language — Foundation 1.1

**Một nền học nhỏ nhưng làm thật: hiểu → nhận diện → gọi nhớ → ôn đúng lịch.**

Bộ nguồn mới, lấy hướng trải nghiệm từ `hungaistudio-main.zip`. Đây là dự án riêng để bắt đầu lại có kiểm soát; không thay thế hoặc tự di chuyển dữ liệu web cũ.

**Cập nhật từ v1.0:** đọc [CAP_NHAT_GIAO_DIEN_V1_1.md](CAP_NHAT_GIAO_DIEN_V1_1.md). Giao diện v1.1 dùng nền xanh đen, xanh lá và điều hướng ngang theo ảnh tham khảo; lõi học/dữ liệu giữ nguyên.

## Chạy lần đầu

Cài **Node.js 24 LTS**, giải nén, mở terminal trong thư mục có `package.json`:

```powershell
npm ci   # nếu chưa có package-lock.json (gói zip này không kèm theo) hãy chạy "npm install" một lần để tạo rồi commit
npm run check
npm run dev
```

Mở **http://localhost:3000**. Cửa sổ terminal cần mở khi học trên máy. `Ctrl+C` để dừng. Nếu PowerShell chặn `npm.ps1`, dùng `npm.cmd ci`, `npm.cmd run check`, `npm.cmd run dev`; không cần đổi execution policy toàn máy.

Hướng dẫn từng bước cho GitHub Desktop: **[BAT_DAU_GITHUB_DESKTOP.md](BAT_DAU_GITHUB_DESKTOP.md)**.

## Dùng được ngay

- Giao diện tối, bố cục responsive, điều hướng riêng trên điện thoại; không có cửa sổ AI nổi che bài.
- 30 từ thực, 5 bộ, 4 ngôn ngữ: Anh, Hàn, Nhật, Trung. Một bộ tiếng Anh phòng thí nghiệm.
- Phiên mặc định tối đa 6 từ: học có ngữ cảnh → chọn nghĩa → gõ lại từ.
- Sai được luyện lại; sai liên tiếp 3 lần thì quay về xem từ/câu. Không trừ điểm hay giả vờ đã thuộc.
- Tạm dừng, mở lại, tiếp tục đúng bước; hoàn tất từng từ ghi lịch SRS một lần trong phiên.
- Kho từ có tìm kiếm và ví dụ. Lịch ôn và thống kê được tính từ dữ liệu thật.
- IndexedDB dùng giao dịch nguyên tử, chống bấm trùng và xung đột hai tab.
- Sao lưu JSON gồm nội dung + tiến độ + phiên học, kiểm tra SHA-256 và schema; giữ bản trước khôi phục.
- PWA ở bản build: cache vỏ ứng dụng và nội dung đóng gói; không cache API; bản cập nhật chờ đóng các tab cũ.
- TypeScript strict, kiểm thử domain/storage/UI, CI trên GitHub, lockfile cố định.

## Phạm vi cần hiểu rõ

**Bản này học trên một thiết bị; chưa có tài khoản, đồng bộ đám mây, gia sư AI hay quản trị nhiều người dùng.** Các cổng tích hợp nằm ở `src/integrations/contracts.ts`, chưa có adapter. Không có bảng xếp hạng hoặc người học giả.

Đây là **nền tảng để phát triển**, chưa phải bản production đã nghiệm thu trên điện thoại thật. Tên gọi SM-2 chỉ thuật toán nền được tùy biến; không phải FSRS, không suy ra trình độ CEFR từ vài lượt học.

Dữ liệu cũ không tự nhập. Phiên 20 thẻ đã được kiểm tra bằng dữ liệu của nền mới; việc đó **không chứng minh tương thích dữ liệu web cũ**.

## Các lệnh

| Lệnh              | Công dụng                                    |
| ----------------- | -------------------------------------------- |
| `npm ci`          | Cài đúng phiên bản trong lockfile            |
| `npm run dev`     | Phát triển trên máy ở cổng cố định 3000      |
| `npm run check`   | Lint → typecheck → test → build              |
| `npm run build`   | Tạo bản tĩnh và service worker trong `dist/` |
| `npm run preview` | Xem bản build ở cổng 3000 (cùng cổng với dev: dừng dev trước khi chạy preview)                    |
| `npm run format`  | Định dạng mã nguồn                           |

`dist/` và `node_modules/` không commit. Không mở `index.html` bằng nhấp đúp. Dev và preview dùng cùng cổng 3000 nên dùng chung một kho dữ liệu trên trình duyệt, nhưng đổi cổng hoặc tên miền sẽ là kho khác; dùng sao lưu để chuyển. Lần cài phụ thuộc đầu tiên cần mạng.

## Bản đồ mã nguồn

```text
src/
  domain/        Schema, máy trạng thái học, lịch SRS; không phụ thuộc React/DB
  data/          Nội dung gốc có ID ổn định; khởi tạo dữ liệu trống
  storage/       Giao dịch IndexedDB, sao lưu/khôi phục
  integrations/  Hợp đồng tài khoản, AI và đồng bộ (chưa nối dịch vụ)
  app/           Các trang và giao diện phiên học
  main.tsx       Mở DB, ranh giới lỗi, đăng ký PWA
  style.css      Thiết kế responsive, focus, reduced-motion
```

Đọc tiếp: [kiến trúc](docs/ARCHITECTURE.md), [quy tắc dữ liệu](docs/DATA_CONTRACT.md), [lộ trình](docs/ROADMAP.md), [nhập nội dung](docs/CONTENT_IMPORT.md), [nghiệm thu](docs/ACCEPTANCE.md), [báo cáo kiểm tra](docs/VERIFICATION.md).

Ngày bàn giao: 19/10/2026, giờ Việt Nam. Không kèm khóa bí mật, dữ liệu tài khoản hoặc lịch sử học cá nhân.

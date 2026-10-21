# Báo cáo kiểm tra v1.3.0

Môi trường tạo bản này **không có mạng** nên không chạy được `npm ci`, `vite build`, ESLint với cấu hình thật và các test cần `jsdom`/`fake-indexeddb`. Dưới đây là những gì **đã chạy thật** và những gì **chưa**.

## Đã chạy (đạt)
| Hạng mục | Cách chạy |
|---|---|
| Test domain: máy trạng thái, SM-2 3 mức, ngày UTC+7, xáo trộn, đáp án, che chỗ trống, chọn thẻ | `tsx tests/learning.test.ts`, `tests/domain.test.ts` |
| Test nhập nội dung: CSV (BOM, `;`, ngoặc kép), JSON, lỗi theo dòng, trùng, nhập lại, xuất→nhập | `tsx tests/import.test.ts` |
| Test kho + sao lưu (zod 3.23.8 thật; chế độ bộ nhớ vì Node không có IndexedDB) | `tsx tests/storage.test.ts` |
| Test kiến trúc, sinh service worker | `tsx tests/architecture.test.ts`, `tests/pwa.test.ts` |
| Kiểm tra kiểu toàn `src/` và `tests/` ở chế độ strict | `tsc` với khai báo React **tạm thay thế** (không có `@types/react`) |
| Kết xuất `HomeView`/`AppHeader` tương đương ui/navigation test | `react-dom/server` + so khớp chuỗi (thay jsdom) |
| Kịch bản Chromium thật trên **IndexedDB thật**: học trọn phiên 6 từ (cố ý sai 1 thẻ, bấm Enter hai lần), nhập CSV mẫu, đổi ngôn ngữ, tải lại trang, học bộ ngữ pháp, giao diện điện thoại 390 px (không tràn ngang), không có lỗi console | Playwright + bản đóng gói bằng esbuild |
| Service worker thật trong Chromium: cài, precache 9 mục, tải lại **khi offline** vẫn chạy | Playwright, dist lắp thủ công |

Kết quả đáng chú ý từ kịch bản trình duyệt: đúng 6 biên nhận cho 6 thẻ (không trùng), thẻ sai một lần được ghi `hard`, ngày hẹn theo giờ Việt Nam.

## Chưa chạy
- `npm ci` / `npm run check` / `vite build` (gói zip không có `package-lock.json`; chạy `npm install` một lần để tạo rồi commit).
- ESLint với cấu hình của dự án; `tests/ui.test.tsx`, `tests/navigation.test.tsx` bản gốc (cần `jsdom`).
- Nhánh IndexedDB của `repository.ts` chỉ được kiểm bằng kịch bản trình duyệt ở trên, chưa có test tự động với `fake-indexeddb` cho `applyImport`, `removeImportedDeck`, `abandonIncompleteSessions`.
- Thiết bị thật (iOS Safari, bộ gõ CJK, cài PWA) — xem ACCEPTANCE.md.

## Lưu ý khi nâng cấp
Hãy chạy `npm install && npm run check` ngay sau khi giải nén và báo lại lỗi nếu có: các phần chưa chạy ở trên là nơi rủi ro còn lại.

# Kiến trúc

```
src/
  domain/    Logic thuần, không phụ thuộc React hay trình duyệt
             model.ts (schema zod), scheduler.ts (SM-2 tùy biến, chấm correct/hard/again),
             learning.ts (máy trạng thái phiên, chọn thẻ), answers.ts (so khớp đáp án, che chỗ trống),
             choices.ts (đáp án trắc nghiệm), random.ts (xáo trộn có hạt giống), dates.ts (ngày địa phương)
  content/   Nhập/xuất nội dung: csv.ts, importer.ts (đọc → kiểm tra → kế hoạch nhập), taxonomy.ts, templates.ts
  storage/   repository.ts (IndexedDB + dự phòng bộ nhớ), backup.ts (xuất/khôi phục có SHA-256)
  data/      catalog.json (nội dung đóng gói), initial.ts
  app/       Giao diện React; không chứa logic học
  integrations/  Hợp đồng cho tài khoản/AI (chưa nối)
scripts/     test.mjs, build-pwa.mjs (sinh service worker từ dist/)
```

Quy tắc phụ thuộc: `domain` và `content` chỉ import kiểu từ `model.ts`; `app` gọi `domain`/`storage`, không ngược lại (có test kiểm tra).

## Luồng một phiên
1. `selectSessionCards` chọn thẻ theo lịch ôn → `startLearningSession` đóng băng danh sách thẻ.
2. Học mới: ngữ cảnh → nhận diện → gọi nhớ. Ôn tập: gọi nhớ trước.
3. Mỗi lần sai tăng `cardMistakes[cardId]`. Khi gõ đúng: `outcomeFromMistakes` (0 lỗi = correct, 1–2 = hard, ≥3 hoặc "không nhớ" = again) → `calculateSrsReview`.
4. `commitCardReview` ghi biên nhận + lịch ôn + phiên trong một giao dịch; mã biên nhận `receipt-<phiên>-<thẻ>` nên ghi trùng bị chặn.

## Lưu trữ
IndexedDB `mr_dau_language_foundation` (v1): `decks`, `cards`, `srs`, `receipts`, `sessions`. Thay đổi v1.3 chỉ **cộng thêm trường tùy chọn**, không đổi cấu trúc kho. Mỗi lần khởi động, nội dung đóng gói được upsert theo mã ổn định và chỉ tạo lịch ôn cho thẻ chưa có.

## Service worker
`scripts/build-pwa.mjs` quét `dist/` và sinh `sw.js`: precache toàn bộ tệp tĩnh, tên cache theo mã băm nội dung, không `skipWaiting`/`clients.claim` tự động.

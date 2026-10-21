# Working contract for Mr. Đậu Language Foundation

Read README.md, docs/ARCHITECTURE.md, docs/DATA_CONTRACT.md and docs/VERIFICATION.md before changing learning or storage.

- Preserve stable content IDs and user data. No delete/reset/reseed as an error-recovery strategy.
- Keep domain functions pure. UI dispatches commands; it never mutates schedules or counters directly.
- Session queue is a frozen snapshot. New answers use expectedStep; one review receipt per session/card.
- Every review receipt, SRS update and session transition must commit together in one storage transaction.
- Schema changes need explicit version migration, backup/recovery behavior, and meaningful migration tests. Unsupported versions fail closed.
- Distinguish real functionality, disconnected integrations, sample learning content and simulated test environments. Never invent AI feedback, users, progress, scores or a passing QA result.
- Read actual source before changing it. Keep changes small enough to review and describe the user-visible outcome.
- Every behavioral change must have appropriate regression coverage. Do not add tests that merely repeat styling or implementation details.
- Run npm run check before handing off. CI is the same command. Report any check that could not run.
- Mobile layouts: no floating controls over answers; touch targets, visible focus, IME composition, keyboard and safe areas matter.
- Do not put API keys in VITE\_\* variables or ship privileged credentials. Auth/admin authorization belongs on a server when implemented.
- Keep AI, auth and sync behind integration ports. A proposed provider is not a connected feature.
- No production deployment in routine development. Use a separate preview when deployment is requested.
- Do not import the old application's progress or replace its repo until an explicit migration has been implemented and verified.

## v1.3
- Nhập nội dung nằm ở `src/content/` (thuần, không phụ thuộc React/zod); mọi thay đổi định dạng tệp phải cập nhật `docs/CONTENT_IMPORT.md` và `tests/import.test.ts`.
- Chất lượng nhớ chỉ tính từ `cardMistakes` qua `outcomeFromMistakes`; không thêm số liệu hiển thị nào không có nguồn từ biên nhận.
- Ngày luôn dùng `src/domain/dates.ts`; không dùng `toISOString().split("T")`.

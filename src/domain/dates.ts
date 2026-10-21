/**
 * Ngày theo múi giờ của thiết bị (YYYY-MM-DD).
 * Không dùng toISOString(): nó trả ngày UTC, khiến người học ở UTC+7
 * học trước 7h sáng bị tính là "hôm qua".
 */
export function localDateString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Cộng số ngày theo lịch địa phương (không bị lệch khi đổi giờ mùa hè). */
export function addDaysLocal(date: Date, days: number): string {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
  return localDateString(next);
}

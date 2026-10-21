export const NAV_TABS = ["home", "library", "content", "review", "progress", "settings"] as const;
export type NavTab = (typeof NAV_TABS)[number];

/** Đọc tab từ URL hash; hash lạ hoặc rỗng quay về trang Hôm nay. */
export function parseTabFromHash(hash: string): NavTab {
  const raw = hash.replace(/^#\/?/, "").toLowerCase();
  return (NAV_TABS as readonly string[]).includes(raw) ? (raw as NavTab) : "home";
}

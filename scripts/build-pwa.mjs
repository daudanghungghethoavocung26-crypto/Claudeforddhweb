import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

/**
 * Sinh dist/sw.js từ danh sách tệp THẬT trong dist/.
 * - Precache toàn bộ JS/CSS/ảnh đã băm tên → chạy ngoại tuyến được.
 * - Tên cache chứa mã băm nội dung → mỗi bản deploy là một cache mới, bản cũ bị xóa khi kích hoạt.
 * - Không skipWaiting/clients.claim tự động: bản mới chờ đến khi đóng hết tab cũ (không đổi code giữa phiên học).
 *   Ứng dụng có thể gửi {type:"SKIP_WAITING"} nếu sau này muốn có nút "Cập nhật ngay".
 */
export function listFiles(dir, base = dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFiles(full, base));
    else out.push("/" + path.relative(base, full).split(path.sep).join("/"));
  }
  return out.sort();
}

export function shouldPrecache(url) {
  const name = url.split("/").pop() ?? "";
  if (url === "/sw.js") return false;
  if (name.startsWith("_") || name.endsWith(".map")) return false; // _headers, _redirects, sourcemap
  return true;
}

export function buildServiceWorker(distDir) {
  const files = listFiles(distDir).filter(shouldPrecache);
  const hash = crypto.createHash("sha256");
  for (const url of files) {
    hash.update(url);
    hash.update(fs.readFileSync(path.join(distDir, url)));
  }
  const version = hash.digest("hex").slice(0, 12);
  const precache = ["/", ...files];

  const code = `// Service Worker của Mr. Đậu Language — tạo tự động bởi scripts/build-pwa.mjs
const CACHE_PREFIX = "mr-dau-";
const CACHE_NAME = CACHE_PREFIX + ${JSON.stringify(version)};
const PRECACHE = ${JSON.stringify(precache, null, 2)};

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Trang: ưu tiên mạng (luôn lấy index mới nhất), mất mạng thì dùng bản đã lưu.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() => caches.match("/index.html").then((r) => r || caches.match("/")))
    );
    return;
  }

  // Tệp tĩnh đã băm tên: ưu tiên cache.
  event.respondWith(
    caches.match(request).then((cached) => cached || fetch(request).catch(() => Response.error()))
  );
});
`;
  return { code, version, precache };
}

// Chạy trực tiếp: node scripts/build-pwa.mjs [thư-mục-dist]
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const distDir = path.resolve(process.argv[2] ?? "dist");
  if (!fs.existsSync(distDir)) {
    console.error(`✗ Không thấy thư mục ${distDir}. Hãy chạy vite build trước.`);
    process.exit(1);
  }
  const { code, version, precache } = buildServiceWorker(distDir);
  fs.writeFileSync(path.join(distDir, "sw.js"), code, "utf-8");
  console.log(`✓ dist/sw.js: ${precache.length} mục precache, phiên bản ${version}`);
}

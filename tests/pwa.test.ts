import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { assert } from "./helpers.ts";

console.log("Testing service worker generation...");

const dist = mkdtempSync(join(tmpdir(), "mrdau-dist-"));
mkdirSync(join(dist, "assets"));
writeFileSync(join(dist, "index.html"), "<html></html>");
writeFileSync(join(dist, "manifest.webmanifest"), "{}");
writeFileSync(join(dist, "assets", "index-abc123.js"), "console.log(1)");
writeFileSync(join(dist, "assets", "index-abc123.css"), "body{}");
writeFileSync(join(dist, "assets", "index-abc123.js.map"), "{}");
writeFileSync(join(dist, "_headers"), "/*");

function build(): string {
  const run = spawnSync(process.execPath, [join("scripts", "build-pwa.mjs"), dist], { encoding: "utf-8" });
  assert(run.status === 0, `build-pwa phải chạy thành công: ${run.stderr}`);
  return readFileSync(join(dist, "sw.js"), "utf-8");
}

const first = build();
assert(first.includes('"/assets/index-abc123.js"'), "precache gồm tệp JS đã băm tên (trước đây bị bỏ sót nên offline hỏng)");
assert(first.includes('"/assets/index-abc123.css"'), "precache gồm CSS");
assert(first.includes('"/index.html"') && first.includes('"/"'), "precache gồm index và /");
const precacheList = JSON.parse(/const PRECACHE = (\[[\s\S]*?\]);/.exec(first)![1]!) as string[];
assert(
  !precacheList.some((u) => u.endsWith(".map") || u.includes("_headers") || u === "/sw.js"),
  "không precache sourcemap, _headers và chính sw.js"
);
assert(!first.includes("skipWaiting();\n});\n\nself.addEventListener(\"activate\"") , "không skipWaiting tự động khi cài đặt");
assert(!first.includes("clients.claim"), "không clients.claim: bản mới chờ đóng tab cũ");
assert(!/return null/.test(first), "không trả null cho respondWith");
const v1 = /CACHE_PREFIX \+ "([0-9a-f]{12})"/.exec(first)?.[1];
assert(v1 !== undefined, "tên cache chứa mã băm nội dung");

writeFileSync(join(dist, "assets", "index-abc123.js"), "console.log(2)");
const second = build();
const v2 = /CACHE_PREFIX \+ "([0-9a-f]{12})"/.exec(second)?.[1];
assert(v2 !== undefined && v2 !== v1, "đổi nội dung thì đổi tên cache (bản cũ không còn bị phục vụ)");
assert(build() === second, "cùng nội dung thì sinh cùng sw.js (build lặp lại được)");

rmSync(dist, { recursive: true, force: true });
console.log("PWA tests passed!");

import { readFileSync, readdirSync } from "node:fs";
import { resolve, join } from "node:path";
import { assert } from "./helpers.ts";

console.log("Testing architectural boundaries and purity...");

const domainDir = resolve("src/domain");
const domainFiles = readdirSync(domainDir).filter((f) => f.endsWith(".ts"));

for (const file of domainFiles) {
  const content = readFileSync(join(domainDir, file), "utf-8");

  assert(
    !content.includes("from \"react\"") && !content.includes("from 'react'"),
    `Domain file ${file} must not import React`
  );
  assert(
    !content.includes("indexedDB") && !content.includes("IDBDatabase"),
    `Domain file ${file} must not reference IndexedDB directly`
  );
}

console.log("Domain purity tests passed!");

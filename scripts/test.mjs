import { readdirSync } from "node:fs";
import { resolve, join } from "node:path";
import { spawn } from "node:child_process";

const testsDir = resolve("tests");
const testFiles = readdirSync(testsDir).filter((file) => file.endsWith(".test.ts") || file.endsWith(".test.tsx"));

console.log(`Running ${testFiles.length} test suites with tsx...`);

let failed = false;

for (const file of testFiles) {
  const filePath = join(testsDir, file);
  console.log(`\n▶ Testing ${file}`);

  await new Promise((res) => {
    const proc = spawn("npx", ["tsx", filePath], {
      stdio: "inherit",
      shell: true,
      env: { ...process.env, NODE_ENV: "test" },
    });

    proc.on("close", (code) => {
      if (code !== 0) {
        failed = true;
        console.error(`✗ ${file} failed with exit code ${code}`);
      } else {
        console.log(`✓ ${file} passed`);
      }
      res(null);
    });
  });
}

if (failed) {
  console.error("\n❌ Some tests failed.");
  process.exit(1);
} else {
  console.log("\n✅ All tests passed successfully!");
}

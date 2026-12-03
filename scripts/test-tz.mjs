// Runs the test suite once per time zone, so the time logic is checked
// against zones with unusual offsets and daylight-saving rules.
import { spawnSync } from "node:child_process";

const zones = [
  "UTC",
  "America/New_York",
  "Europe/London",
  "Asia/Kolkata",
  "Australia/Lord_Howe", // 30-minute DST shift
  "Pacific/Chatham", // UTC+12:45 / +13:45
];

const failed = [];
for (const tz of zones) {
  console.log(`\n=== TZ=${tz}`);
  const result = spawnSync("npx", ["vitest", "--run"], {
    stdio: "inherit",
    env: { ...process.env, TZ: tz },
  });
  if (result.status !== 0) failed.push(tz);
}

if (failed.length > 0) {
  console.error(`\nFailed in: ${failed.join(", ")}`);
  process.exit(1);
}
console.log(`\nPassed in all ${zones.length} time zones.`);

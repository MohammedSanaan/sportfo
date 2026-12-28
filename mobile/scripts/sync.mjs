// npm run sync: checks the settings, writes the files the native projects
// read, then runs `cap sync`. Safe to run any number of times.
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { readAppConfig } from "../app-config.mjs";
import { errorPage } from "./error-page.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const app = readAppConfig();
const write = (path, content) => {
  writeFileSync(`${root}${path}`, content);
  console.log(`wrote ${path}`);
};

if (app.push && !existsSync(`${root}android/app/google-services.json`)) {
  // The Android push plugin crashes the app when Firebase is not configured.
  console.error("SPORTFO_PUSH=1 needs android/app/google-services.json. See README, Push notifications.");
  process.exit(1);
}

mkdirSync(`${root}www`, { recursive: true });
write("www/index.html", errorPage(app.origin));
write("www/error.html", errorPage(app.origin));

if (existsSync(`${root}android`)) {
  write(
    "android/sportfo.properties",
    [`appId=${app.appId}`, `appHost=${app.host}`, `versionName=${app.version}`, `versionCode=${app.buildNumber}`, ""].join("\n"),
  );
}
if (existsSync(`${root}ios`)) {
  write(
    "ios/App/SportFo.xcconfig",
    [
      "// Written by npm run sync. Do not edit.",
      `PRODUCT_BUNDLE_IDENTIFIER = ${app.appId}`,
      `SPORTFO_APP_HOST = ${app.host}`,
      `MARKETING_VERSION = ${app.version}`,
      `CURRENT_PROJECT_VERSION = ${app.buildNumber}`,
      "",
    ].join("\n"),
  );
}

const result = spawnSync("npx", ["cap", "sync", ...process.argv.slice(2)], { cwd: root, stdio: "inherit" });
process.exit(result.status ?? 1);

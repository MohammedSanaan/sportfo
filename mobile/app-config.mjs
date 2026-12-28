// Reads and checks the build settings used by capacitor.config.ts and
// scripts/sync.mjs, so a wrong address fails the build instead of shipping.
import { readFileSync } from "node:fs";

const HOST = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
const APP_ID = /^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*){1,4}$/;

export function buildNumberFor(version) {
  const match = /^(\d+)\.(\d{1,2})\.(\d{1,2})$/.exec(version);
  if (!match) throw new Error(`package.json version "${version}" must look like 1.2.3.`);
  return Number(match[1]) * 10000 + Number(match[2]) * 100 + Number(match[3]);
}

export function readAppConfig(env = process.env, version = packageVersion()) {
  if (!env.SPORTFO_APP_URL) {
    throw new Error("Set SPORTFO_APP_URL to the deployed web app (copy .env.example to .env, then use `npm run sync`).");
  }
  const url = new URL(env.SPORTFO_APP_URL);
  const allowHttp = env.SPORTFO_ALLOW_HTTP === "1";
  if (url.protocol !== "https:" && !(allowHttp && url.protocol === "http:")) {
    throw new Error("SPORTFO_APP_URL must use https.");
  }
  if (url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
    throw new Error("SPORTFO_APP_URL must be an origin only, for example https://app.example.com.");
  }

  const appId = env.SPORTFO_APP_ID || "com.sportfo.app";
  if (!APP_ID.test(appId)) throw new Error("SPORTFO_APP_ID must look like com.example.app.");

  const allowedHosts = (env.SPORTFO_ALLOWED_HOSTS ?? "").split(",").map((host) => host.trim().toLowerCase()).filter(Boolean);
  const badHost = allowedHosts.find((host) => !HOST.test(host));
  if (badHost) throw new Error(`SPORTFO_ALLOWED_HOSTS has "${badHost}". Use full host names, no wildcards, schemes or ports.`);

  const buildNumber = env.SPORTFO_BUILD_NUMBER ? Number(env.SPORTFO_BUILD_NUMBER) : buildNumberFor(version);
  if (!Number.isInteger(buildNumber) || buildNumber < 1 || buildNumber > 2_100_000_000) {
    throw new Error("SPORTFO_BUILD_NUMBER must be a whole number between 1 and 2100000000.");
  }

  return { origin: url.origin, host: url.hostname, insecure: url.protocol === "http:", appId, allowedHosts, version, buildNumber, push: env.SPORTFO_PUSH === "1" };
}

function packageVersion() {
  return JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")).version;
}

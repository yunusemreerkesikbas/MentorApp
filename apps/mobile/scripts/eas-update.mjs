#!/usr/bin/env node
// Publishes an OTA update: `pnpm --filter @mentor/mobile update:production --message "…"`.
// `eas update` does not read the build profiles' `env` in eas.json, so the APP_ENV the channel's builds
// were made with is set here; without it the update would ship the development config.
import { spawnSync } from "node:child_process";

const APP_ENV_BY_CHANNEL = { preview: "staging", production: "production" };

const [channel, ...rest] = process.argv.slice(2);
const appEnv = APP_ENV_BY_CHANNEL[channel];
if (!appEnv) {
  console.error(`Usage: eas-update.mjs <${Object.keys(APP_ENV_BY_CHANNEL).join("|")}> --message "…"`);
  process.exit(1);
}

const isWindows = process.platform === "win32";
// ponytail: npx is a .cmd on Windows and needs the shell, which joins args unquoted; quote them here.
const quote = (arg) => (isWindows && /[\s"&|<>^]/.test(arg) ? `"${arg.replace(/"/g, '\\"')}"` : arg);

// Source maps upload from this process, which never sees EAS environment variables: the token, org and
// project must be set here. Checked before publishing so a half-configured run fails with nothing shipped.
const uploadSourceMaps = Boolean(process.env.SENTRY_AUTH_TOKEN);
const missing = ["SENTRY_ORG", "SENTRY_PROJECT"].filter((name) => !process.env[name]);
if (uploadSourceMaps && missing.length > 0) {
  console.error(`SENTRY_AUTH_TOKEN is set but these are missing: ${missing.join(", ")}. Set them, or unset the token.`);
  process.exit(1);
}

function run(command, args, onFailure) {
  const result = spawnSync(command, args.map(quote), {
    stdio: "inherit",
    shell: isWindows,
    // The uploader falls back to sentry.io only when the plugin entry carries props; ours has none.
    env: { SENTRY_URL: "https://sentry.io/", ...process.env, APP_ENV: appEnv },
  });
  if (result.status !== 0) {
    if (onFailure) console.error(onFailure);
    process.exit(result.status ?? 1);
  }
}

run("npx", ["--yes", "eas-cli@latest", "update", "--channel", channel, "--environment", channel, ...rest]);

// Readable stack traces for code that arrived by OTA: upload the exported bundle's source maps.
if (uploadSourceMaps) {
  run(
    "npx",
    ["sentry-expo-upload-sourcemaps", "dist"],
    `The update is published; only the source map upload failed. Retry it from apps/mobile with: SENTRY_URL=${process.env.SENTRY_URL ?? "https://sentry.io/"} npx sentry-expo-upload-sourcemaps dist`,
  );
} else {
  console.warn("SENTRY_AUTH_TOKEN is not set: this update's source maps were not uploaded to Sentry.");
}

#!/usr/bin/env node
/**
 * Bumps versionCode/versionName in a freshly-generated Capacitor Android
 * project's app/build.gradle so each CI build is distinguishable (and a
 * signed release build can be uploaded again to Play Store, which
 * requires a strictly increasing versionCode).
 *
 * Reads the new versionCode from the ANDROID_VERSION_CODE env var
 * (CI sets this to the GitHub Actions run number). Falls back to doing
 * nothing if that env var isn't set, so local/manual builds are unaffected.
 *
 * Usage: node scripts/bump-version-code.js android/app/build.gradle
 */
const fs = require("fs");

const file = process.argv[2];
if (!file) {
  console.error("Usage: node bump-version-code.js <path-to-build.gradle>");
  process.exit(1);
}

const code = parseInt(process.env.ANDROID_VERSION_CODE || "", 10);
if (!code || Number.isNaN(code)) {
  console.log("ANDROID_VERSION_CODE not set, leaving versionCode/versionName as-is.");
  process.exit(0);
}

let gradle = fs.readFileSync(file, "utf8");

if (!/versionCode\s+\d+/.test(gradle)) {
  console.error("Could not find 'versionCode <number>' in build.gradle — template may have changed.");
  process.exit(1);
}
gradle = gradle.replace(/versionCode\s+\d+/, "versionCode " + code);

if (/versionName\s+"[^"]*"/.test(gradle)) {
  gradle = gradle.replace(/versionName\s+"[^"]*"/, 'versionName "1.0.' + code + '"');
}

fs.writeFileSync(file, gradle, "utf8");
console.log("Patched " + file + " with versionCode " + code + ".");

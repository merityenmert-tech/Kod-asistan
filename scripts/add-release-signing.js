#!/usr/bin/env node
/**
 * Patches a freshly-generated Capacitor Android project's app/build.gradle
 * to add a release signingConfig that reads its values from environment
 * variables (set from GitHub Actions secrets in CI, or exported locally).
 *
 * Usage: node scripts/add-release-signing.js android/app/build.gradle
 */
const fs = require("fs");

const file = process.argv[2];
if (!file) {
  console.error("Usage: node add-release-signing.js <path-to-build.gradle>");
  process.exit(1);
}

let gradle = fs.readFileSync(file, "utf8");

if (gradle.includes("signingConfigs.release")) {
  console.log("Release signing already present, skipping patch.");
  process.exit(0);
}

const signingConfigsBlock = `android {
    signingConfigs {
        release {
            storeFile file(System.getenv("ANDROID_KEYSTORE_PATH") ?: "release.keystore")
            storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")
            keyAlias System.getenv("ANDROID_KEY_ALIAS")
            keyPassword System.getenv("ANDROID_KEY_PASSWORD")
        }
    }
`;

if (!gradle.includes("android {")) {
  console.error("Could not find 'android {' block in build.gradle — template may have changed.");
  process.exit(1);
}
gradle = gradle.replace("android {", signingConfigsBlock);

if (!gradle.includes("minifyEnabled false")) {
  console.error("Could not find release buildType anchor ('minifyEnabled false') — template may have changed.");
  process.exit(1);
}
gradle = gradle.replace(
  "minifyEnabled false",
  "signingConfig signingConfigs.release\n            minifyEnabled false"
);

fs.writeFileSync(file, gradle, "utf8");
console.log("Patched " + file + " with release signingConfig.");

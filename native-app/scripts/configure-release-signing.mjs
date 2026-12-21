import fs from "node:fs";
import path from "node:path";

const gradlePath = path.resolve("android/app/build.gradle");
if (!fs.existsSync(gradlePath)) {
  throw new Error("Nie znaleziono android/app/build.gradle po Expo prebuild.");
}

let source = fs.readFileSync(gradlePath, "utf8");

function findBlock(text, expression, startAt = 0) {
  const match = expression.exec(text.slice(startAt));
  if (!match) return null;
  const matchStart = startAt + match.index;
  const open = text.indexOf("{", matchStart);
  if (open < 0) return null;

  let depth = 0;
  let quote = null;
  let escaped = false;
  let lineComment = false;
  let blockComment = false;

  for (let i = open; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (lineComment) {
      if (ch === "\n") lineComment = false;
      continue;
    }
    if (blockComment) {
      if (ch === "*" && next === "/") {
        blockComment = false;
        i++;
      }
      continue;
    }
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === "/" && next === "/") {
      lineComment = true;
      i++;
      continue;
    }
    if (ch === "/" && next === "*") {
      blockComment = true;
      i++;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === "`") {
      quote = ch;
      continue;
    }
    if (ch === "{") depth++;
    if (ch === "}") {
      depth--;
      if (depth === 0) return { start: matchStart, open, close: i };
    }
  }
  throw new Error("Niezamknięty blok Gradle: " + expression);
}

const signingConfigs = findBlock(source, /signingConfigs\s*\{/m);
if (!signingConfigs) throw new Error("Brak signingConfigs w android/app/build.gradle.");
const signingBody = source.slice(signingConfigs.open + 1, signingConfigs.close);

if (!/\brelease\s*\{/m.test(signingBody)) {
  const releaseSigning = [
    "",
    "        release {",
    "            if (project.hasProperty('MYAPP_UPLOAD_STORE_FILE')) {",
    "                storeFile file(MYAPP_UPLOAD_STORE_FILE)",
    "                storePassword MYAPP_UPLOAD_STORE_PASSWORD",
    "                keyAlias MYAPP_UPLOAD_KEY_ALIAS",
    "                keyPassword MYAPP_UPLOAD_KEY_PASSWORD",
    "            }",
    "        }",
    ""
  ].join("\n");
  source =
    source.slice(0, signingConfigs.close) +
    releaseSigning +
    source.slice(signingConfigs.close);
}

const buildTypes = findBlock(source, /buildTypes\s*\{/m);
if (!buildTypes) throw new Error("Brak buildTypes w android/app/build.gradle.");
const localBuildTypes = source.slice(buildTypes.open + 1, buildTypes.close);
const releaseBlock = findBlock(localBuildTypes, /\brelease\s*\{/m);
if (!releaseBlock) throw new Error("Brak buildTypes.release w android/app/build.gradle.");

const absoluteRelease = {
  open: buildTypes.open + 1 + releaseBlock.open,
  close: buildTypes.open + 1 + releaseBlock.close
};
let releaseText = source.slice(absoluteRelease.open + 1, absoluteRelease.close);
releaseText = releaseText.replace(/^\s*signingConfig\s+signingConfigs\.\w+\s*\r?\n?/m, "");
releaseText = "\n            signingConfig signingConfigs.release\n" + releaseText;

source =
  source.slice(0, absoluteRelease.open + 1) +
  releaseText +
  source.slice(absoluteRelease.close);

fs.writeFileSync(gradlePath, source);
console.log("Android release build configured with the persistent private BrawlDaily signing key.");
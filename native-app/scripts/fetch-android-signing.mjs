import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const requestUrl = process.env.ACTIONS_ID_TOKEN_REQUEST_URL;
const requestToken = process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN;
const endpoint =
  process.env.ANDROID_SIGNING_ENDPOINT ??
  "https://brawldaily-pl.vercel.app/api/internal/android-signing";

if (!requestUrl || !requestToken) {
  throw new Error("GitHub Actions OIDC token is unavailable. Check id-token: write permission.");
}

const oidcUrl = new URL(requestUrl);
oidcUrl.searchParams.set("audience", endpoint);

const oidcResponse = await fetch(oidcUrl, {
  headers: { Authorization: "Bearer " + requestToken },
  cache: "no-store"
});
if (!oidcResponse.ok) {
  throw new Error("GitHub Actions could not issue an OIDC identity token.");
}

const oidcPayload = await oidcResponse.json();
if (typeof oidcPayload.value !== "string" || !oidcPayload.value) {
  throw new Error("GitHub Actions returned an empty OIDC token.");
}

let signingPayload;
let lastStatus = 0;
for (let attempt = 1; attempt <= 18; attempt++) {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + oidcPayload.value,
      "Content-Type": "application/json"
    },
    body: "{}",
    cache: "no-store"
  });
  lastStatus = response.status;
  signingPayload = await response.json().catch(() => ({}));
  if (response.ok) break;

  if (![404, 503].includes(response.status) || attempt === 18) {
    throw new Error(
      "BrawlDaily signing endpoint returned HTTP " +
        response.status +
        ": " +
        (signingPayload.error ?? "unknown error")
    );
  }
  console.log("Waiting for the protected signing endpoint to finish deploying (" + attempt + "/18).");
  await new Promise((resolve) => setTimeout(resolve, 10000));
}

if (lastStatus !== 200 || !signingPayload) {
  throw new Error("BrawlDaily signing endpoint did not become available.");
}

const { keystoreBase64, storePassword, keyAlias, keyPassword } = signingPayload;
if (
  typeof keystoreBase64 !== "string" ||
  typeof storePassword !== "string" ||
  typeof keyAlias !== "string" ||
  typeof keyPassword !== "string"
) {
  throw new Error("BrawlDaily signing endpoint returned incomplete signing data.");
}

const keystore = Buffer.from(keystoreBase64, "base64");
if (keystore.length < 1500) {
  throw new Error("The returned Android signing keystore is invalid or incomplete.");
}

const appDirectory = process.cwd();
const androidAppDirectory = path.join(appDirectory, "android", "app");
fs.mkdirSync(androidAppDirectory, { recursive: true });

const keystorePath = path.join(androidAppDirectory, "brawldaily-upload.p12");
fs.writeFileSync(keystorePath, keystore, { mode: 0o600 });

const gradleProperties = path.join(appDirectory, "android", "gradle.properties");
const signingProperties = [
  "",
  "MYAPP_UPLOAD_STORE_FILE=brawldaily-upload.p12",
  "MYAPP_UPLOAD_STORE_PASSWORD=" + storePassword,
  "MYAPP_UPLOAD_KEY_ALIAS=" + keyAlias,
  "MYAPP_UPLOAD_KEY_PASSWORD=" + keyPassword,
  ""
].join("\n");

fs.appendFileSync(gradleProperties, signingProperties, { encoding: "utf8", mode: 0o600 });

const keytoolEnv = {
  ...process.env,
  MYAPP_UPLOAD_STORE_PASSWORD: storePassword
};
const keytool = spawnSync(
  "keytool",
  [
    "-list",
    "-v",
    "-storetype",
    "PKCS12",
    "-keystore",
    keystorePath,
    "-storepass:env",
    "MYAPP_UPLOAD_STORE_PASSWORD"
  ],
  { encoding: "utf8", env: keytoolEnv, maxBuffer: 1024 * 1024 }
);

if (keytool.error) {
  throw new Error("Nie udało się uruchomić keytool do weryfikacji magazynu PKCS#12.");
}
if (keytool.status !== 0) {
  const diagnostic = [keytool.stderr, keytool.stdout]
    .filter(Boolean)
    .join("\\n")
    .replaceAll(storePassword, "[REDACTED]")
    .slice(-1800);
  throw new Error(
    "Magazyn podpisujący BrawlDaily nie przechodzi kontroli PKCS#12. " +
    "Sprawdź parę ANDROID_SIGNING_KEYSTORE_B64 / ANDROID_SIGNING_STORE_PASSWORD " +
    "w środowisku produkcyjnym Vercel. keytool: " + diagnostic
  );
}
const aliases = [...(keytool.stdout ?? "").matchAll(/^Alias name:\\s*(.+)$/gm)]
  .map((match) => match[1].trim());
if (!aliases.includes(keyAlias.trim())) {
  throw new Error("Magazyn PKCS#12 nie zawiera oczekiwanego aliasu klucza.");
}
if (!(keytool.stdout ?? "").includes("Entry type: PrivateKeyEntry")) {
  throw new Error("Oczekiwany alias nie wskazuje na PrivateKeyEntry; przerwano release.");
}
console.log("PKCS#12 preflight passed. Expected alias and private-key entry are present.");
console.log("Retrieved the authorized BrawlDaily release signing key using GitHub OIDC.");
console.log("Signing material was written only to this ephemeral GitHub Actions runner.");
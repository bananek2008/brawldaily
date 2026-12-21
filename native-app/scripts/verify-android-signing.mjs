import { spawnSync } from "node:child_process";
import path from "node:path";

const keystorePath = path.resolve("android/app/brawldaily-upload.p12");
const storePassword = process.env.MYAPP_UPLOAD_STORE_PASSWORD;
const keyAlias = process.env.MYAPP_UPLOAD_KEY_ALIAS;

if (!storePassword || !keyAlias) {
  throw new Error("Brak kompletnych danych podpisywania Androida w środowisku procesu.");
}

const result = spawnSync(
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
  {
    encoding: "utf8",
    env: process.env,
    maxBuffer: 1024 * 1024
  }
);

if (result.error) {
  throw new Error("Nie udało się uruchomić keytool do weryfikacji magazynu PKCS#12.");
}

if (result.status !== 0) {
  const diagnostic = [result.stderr, result.stdout]
    .filter(Boolean)
    .join("\n")
    .replaceAll(storePassword, "[REDACTED]")
    .slice(-1800);
  throw new Error(
    "Magazyn podpisujący BrawlDaily nie przechodzi kontroli PKCS#12. " +
    "Sprawdź parę ANDROID_SIGNING_KEYSTORE_B64 / ANDROID_SIGNING_STORE_PASSWORD " +
    "w środowisku produkcyjnym Vercel. keytool: " + diagnostic
  );
}

const output = result.stdout ?? "";
const aliases = [...output.matchAll(/^Alias name:\s*(.+)$/gm)].map((match) => match[1].trim());
const expectedAlias = keyAlias.trim();
if (!aliases.includes(expectedAlias)) {
  throw new Error("Magazyn PKCS#12 jest czytelny, ale nie zawiera oczekiwanego aliasu klucza.");
}

if (!output.includes("Entry type: PrivateKeyEntry")) {
  throw new Error("Oczekiwany alias nie wskazuje na PrivateKeyEntry; przerwano release.");
}

console.log("PKCS#12 preflight passed. Expected alias and private-key entry are present.");

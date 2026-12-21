# BrawlDaily

BrawlDaily is a player platform for Brawl Stars with a shared API and database, a native Android client, and administrator tools.

## Project structure

- `app/` — Next.js API routes and server-side application endpoints.
- `lib/` — database, authentication and server helpers.
- `native-app/` — standalone Expo / React Native Android client. This is a native application, not a WebView wrapper.
- `.github/workflows/` — web validation, native Android validation and signed APK release workflows.

## Architecture

The native client uses the existing BrawlDaily API at `https://brawldaily-pl.vercel.app`. Authentication is handled by Better Auth, with session storage on Android through Expo SecureStore. Player accounts, progress, BrawlCoins, missions, rewards and market data remain in the existing backend/database.

## 📲 Pobierz aplikację na Androida

[![Pobierz BrawlDaily APK](https://img.shields.io/badge/Android-Pobierz%20APK-3DDC84?style=for-the-badge&logo=android&logoColor=white)](https://github.com/bananek2008/brawldaily/releases/latest/download/BrawlDaily.apk)

[Zobacz wszystkie wydania BrawlDaily](https://github.com/bananek2008/brawldaily/releases)

Przycisk pobiera bezpośrednio plik `BrawlDaily.apk` z najnowszego stabilnego GitHub Release. Nie prowadzi do tymczasowych artefaktów debugowych z GitHub Actions. Do czasu opublikowania pierwszego podpisanego wydania produkcyjnego pod tym adresem nie będzie jeszcze pliku APK.

## Local development

Root web/API project:

```bash
pnpm install
pnpm dev
```

Native Android application:

```bash
cd native-app
npm install
npm run prepare:assets
npx expo start
```

To generate the Android project locally:

```bash
npx expo prebuild --platform android
```

## Android APK

The `BrawlDaily Android App` GitHub Actions workflow builds a release APK, verifies its package ID and signature, and publishes `BrawlDaily.apk` as a GitHub Release asset.

The Android application ID is `pl.brawldaily.app`. The current native release uses version `1.0.2`; its version code is generated above the previous Java application's version code so Android accepts it as an update.

The private signing key must remain in the protected Vercel environment used by the repository-bound GitHub OIDC signing endpoint. Do not commit keystores, signing passwords, API keys or production credentials.

## Validation

The native validation workflow runs Expo configuration checks, TypeScript validation, Android prebuild and a debug APK compilation. A successful validation build is not, by itself, proof of production signing or on-device feature parity; those are verified separately before release.

# BrawlDaily — native Android client

BrawlDaily's Android client is built with Expo and React Native. It is a standalone native application and does not display the website in a WebView.

## Architecture

- `App.tsx` contains native screens, navigation, player modules, administrator tools and the visual element editor.
- `lib/auth-client.ts` uses Better Auth's Expo client and Expo SecureStore for the signed-in session.
- The client communicates with the existing BrawlDaily API at `https://brawldaily-pl.vercel.app`.
- Account records, BrawlCoins, missions, rewards, market inventory and player progress remain in the existing backend/database.
- The visual editor stores documents through `/api/site-builder` and supports the native page paths listed in the editor.

The app needs an internet connection for sign-in, synchronization and server-backed features. Some administrator actions are intentionally unavailable to non-admin accounts and are also checked by the server.

## Local development

```bash
npm install
npm run prepare:assets
npx expo start
```

Generate an Android project:

```bash
npx expo prebuild --platform android
```

Compile a local debug APK:

```bash
cd android
./gradlew --no-daemon :app:assembleDebug
```

## Visual editor

The administrator-only editor supports all native document paths: home, connect, missions, achievements, rewards, wallet, market, seasons, inventory, rankings, friends, profile, favorites, analytics and reports.

It provides draggable elements, center snapping guides, resize handles, element layers, image selection, style and action properties, countdowns, and dirty-state protection when switching pages or leaving the editor. Home-screen documents are loaded into the visible home screen after authentication and refreshed after successful saves.

## Release APK

The `BrawlDaily Android App` GitHub Actions workflow:

1. Generates a clean Android project with Expo prebuild.
2. Retrieves Android signing material through a repository-bound GitHub Actions OIDC identity.
3. Builds the signed release APK.
4. Verifies the APK signature and application ID `pl.brawldaily.app`.
5. Publishes `BrawlDaily.apk` as a GitHub Release asset.

The keystore is not stored in the repository or GitHub Actions artifacts. The signing endpoint requires the protected Vercel environment variables `ANDROID_SIGNING_KEYSTORE_B64`, `ANDROID_SIGNING_STORE_PASSWORD`, `ANDROID_SIGNING_KEY_ALIAS` and `ANDROID_SIGNING_KEY_PASSWORD`.

## Versioning

The native app version is `1.0.2`. Android `versionCode` is generated from a base above the previous Java application's version code. Increase the app version deliberately for user-facing releases; do not lower the package ID or signing identity, because Android updates require them to match.

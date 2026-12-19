# BrawlDaily — native Android migration

BrawlDaily is being moved from a Next.js web UI to a native Android client. The Android source is in the android folder and does not embed the old site in a WebView.

## Existing backend and user data

- The existing PostgreSQL database and user records remain the source of truth.
- The current Vercel API remains the backend host while the Android client is ported.
- Android authenticates through the existing Better Auth email/password endpoint and stores returned session cookies in private app preferences.
- No database password, Better Auth secret, Neon credential, administrator secret or Vercel token is placed in the APK.

## Build and preview

The workflow in .github/workflows/android.yml builds an installable Debug APK for pull requests and uploads it as an Actions artifact. Pushes to the migration branch also publish a GitHub pre-release with the preview APK and source archive.

The current preview uses application ID pl.brawldaily.app.preview. It can be installed alongside a future signed production build.

## Migration status

The native foundation currently includes:
- native Android login and logout connected to the existing Better Auth session;
- a native home screen and API-backed modules for missions, achievements, rewards, wallet, market, seasons, inventory, rankings, friends, profile, favorites, analytics and reports;
- market item purchases through the existing authenticated API;
- a first native home-screen text editor for administrators, saving through the existing page-builder storage.

This is an initial native migration milestone, not feature parity with every page and administrator tool in the former web application. Before the old website UI can be retired permanently, the remaining web-only screens and workflows must be ported and tested natively. Keep the API and PostgreSQL database online throughout that migration.

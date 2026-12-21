# BrawlDaily native unification — implementation record

## Decision

The approved target is one Expo / React Native Android client, backed by the existing Vercel API and the existing Neon PostgreSQL database. The native client must not become a WebView.

The legacy `android/` Java client is retained during migration. It is not safe to delete or archive it until the Expo client passes the feature-parity checklist and a signed production APK has been installed and exercised.

## Current repository map (observed)

- `native-app/`: Expo SDK 55 / React Native 0.83 client; `App.tsx` currently contains the app shell, navigation, module rendering, and editor UI.
- `native-app/lib/auth-client.ts`: Better Auth Expo client, using Expo SecureStore.
- `native-app/lib/types.ts`: shared client response and editor element types.
- `native-app/scripts/`: asset preparation, OIDC signing-material retrieval, and generated Gradle signing configuration.
- `android/`: separate legacy Java Android client; keep it intact during parity work.
- `app/api/`: existing Next.js API routes and authentication endpoints.
- `lib/db/schema.ts`: Drizzle schema for the existing PostgreSQL database.
- `.github/workflows/validate-native.yml`: Expo config, TypeScript, and debug APK validation.
- `.github/workflows/build-android.yml`: production APK build, OIDC signing-material retrieval, signature verification, and GitHub Release publishing.

## Existing production boundaries

- Vercel project `brawldaily` remains the API host.
- The mobile client defaults to `https://brawldaily-pl.vercel.app`.
- The Vercel environment contains a Neon project identifier, but the currently connected Neon account could not describe or list that project. Do not create a replacement database or run migrations until ownership/access is reconciled.
- The Android signing endpoint only authorizes the repository's `main` release workflow. Do not broaden its OIDC allowlist to feature branches.
- Never put Neon credentials, Better Auth secrets, Vercel tokens, or signing material in the mobile bundle.

## Work plan

1. **Build integrity:** add a safe PKCS#12 preflight check before Gradle so malformed signing material fails with a precise diagnostic, without printing passwords or key material.
2. **Feature inventory:** compare every web route, API operation, role gate, and admin workflow with the Expo client. Track each item as implemented, partial, missing, or blocked.
3. **Native parity:** port missing screens and interactions to Expo while preserving the existing API contracts and authorization checks.
4. **Editor parity:** implement the complete element-level editor and validate save/load round trips against the existing page-builder API.
5. **Data verification:** restore access to the exact Neon project referenced by Vercel; inspect schema and data read-only before any migration.
6. **Release validation:** typecheck, Expo config validation, debug APK build, signed release APK build, signature/applicationId/version checks, and installation/smoke tests.
7. **Repository cleanup:** only after parity and release acceptance, remove duplicated/obsolete build paths in a separate reviewed change.

## Acceptance criteria

- Existing accounts, sessions, balances, progress, and admin data remain in the existing database.
- All existing user-facing modules and admin workflows have an explicit parity result; no fake or placeholder data.
- Admin-only functions are authorized server-side; hiding controls in the client is not sufficient.
- Editor changes persist and reload correctly; element selection and actions do not trigger accidental navigation.
- Android APK is signed with the established release identity, has application ID `pl.brawldaily.app`, and has a monotonically increasing versionCode.
- GitHub Release contains a real, non-empty `BrawlDaily.apk` only after all verification steps pass.

## Safety constraints

- No production database writes, schema migrations, secret rotations, destructive repository cleanup, or production Vercel configuration changes without a separate explicit review.
- Keep all implementation on `refactor/native-unification` until CI and review pass.


## Initial feature-parity inventory (observed route and module IDs)

The repository tree currently contains 32 Next.js page routes and 53 API route handlers. The Expo renderer has dedicated module IDs for: achievements, admin, admin-market, admin-rewards, admin-screen-lock, admin-testers, analytics, connect, favorites, friends, inventory, market, missions, profile, rankings, reports, rewards, seasons, and wallet.

The legacy Java client additionally declares module IDs for: admin-brawlers, admin-navigation, admin-reward-assets, admin-season-content, admin-seasons, admin-site-assets, data-export, and tester-tools. These are explicit parity-review items, not permission to delete the legacy implementation.

Web route surfaces that do not have a same-named dedicated Expo module ID and therefore require an explicit implementation/coverage decision include:

- Brawlers list and detail: `/brawlers`, `/brawlers/[id]`
- Clubs, maps, help, legal documents, settings, tester tools, and Wrapped: `/clubs`, `/maps`, `/help`, `/legal/[doc]`, `/settings`, `/tester`, `/wrapped`
- Authentication and account creation: `/sign-in`, `/sign-up`
- Profile and mission detail routes: `/profile/[slug]`, `/missions/[id]`
- Seasons collection: `/seasons/collection`
- Generic dynamic module route: `/[module]`

The API inventory must be traced endpoint-by-endpoint before a feature is marked complete. A route existing in the backend does not prove that the Expo UI invokes it correctly or that all role checks and mutation flows are represented.

## Implementation progress — native editor

The Expo editor now shares the existing `/api/site-builder` document contract and adds:
- debounced automatic persistence (1.2 seconds after the last edit), with visible save state and no repeated silent retry loop after a failed request;
- undo/redo history for edits, element creation, movement, resizing, and visibility actions;
- searchable layer list;
- persisted border, opacity, text alignment/weight, and image-fit properties rendered by the native preview and the runtime builder canvas;
- editable native screen title/description slots for the home screen and mapped modules, stored in the same builder document without a schema migration.

The API's existing server-side admin check remains authoritative for writes. The mobile UI's admin check is only an additional presentation guard.

### Known parity gap — not complete

The web `components/site-builder.tsx` selects arbitrary existing DOM elements inside its preview iframe. The Expo editor cannot introspect arbitrary React Native views in the same way. It currently edits the registered title/description slots and independently created builder elements; it does **not** yet expose every existing native card, metric, icon, form, and navigation control as a selectable editable layer. Full element parity requires an explicit native component registry and a read/write binding for each screen. Do not mark the editor complete until that registry and Android interaction tests are implemented.

## Latest automated checks

For commit `2bd82cb88701cd50e3ad08764c772809904a42ae`:
- Repository TypeScript workflow: passed.
- Next.js production build: passed.
- Expo configuration and asset preparation: passed in native validation.
- Native TypeScript and Android debug APK compilation: pending at the time of this record.
- Signed production APK: not built or published.

## Required parity evidence per feature

For every web route and API operation, record:
- the web page/component and API handler;
- the mobile screen/component and request path;
- authentication and admin/tester authorization requirements;
- loading, empty, error, and offline behavior;
- mutations and expected persistence/read-back;
- manual smoke-test result on Android.

A feature is not complete solely because its navigation item is visible or a generic JSON renderer can display its response.

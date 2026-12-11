# BrawlDaily mobile distribution — implementation notes

## Architecture constraints

BrawlDaily remains the canonical Next.js application at https://brawldaily-pl.vercel.app.
The Next.js server, Better Auth sessions, PostgreSQL database, API routes, and existing UI
remain in place. The Android shell loads that same production origin; it does not create
a second frontend or copy the database.

This is an initial Capacitor integration point, not a store-ready release. The current
server-rendered application cannot be exported as a self-contained static Android bundle.

## Update model

- Web UI, content, and server-side behavior update when the Vercel deployment is updated.
- Users may need to reopen/reload the app to receive the new deployed version.
- Changes to native Android code, permissions, SDK targets, app identity, or bundled native
  resources require a new signed Android App Bundle and store review.
- Do not implement self-updating APK/AAB downloads or code execution outside the store.

## Store review: no approval guarantee

A WebView-only wrapper can be rejected. Google Play disallows certain low-value WebView
apps and requires meaningful, stable app functionality. Samsung reviews app quality,
uniqueness, screen fit, and metadata. Apple applies a minimum-functionality rule and may
reject repackaged websites. No code change can guarantee acceptance by an independent
store reviewer.

Before public submission, add and test genuinely useful native integrations without
changing the website's visual design (for example: native share sheet, Android back
navigation, reliable file/photo selection and downloads, deep links, push notifications
with a real user benefit, and accessible native permission flows). Do not add fake buttons
or superficial features just to evade review.

## Release blockers to resolve before submission

- Confirm the final legal app identity, package ID, ownership and trademark permissions.
- Produce original adaptive launcher icons and splash assets from approved BrawlDaily artwork.
- Configure production signing in protected CI secrets; never commit keystores or passwords.
- Set and verify the current target SDK and all store-required declarations.
- Publish accurate privacy policy, data-safety/privacy declarations, content rating,
  support contact, screenshots, and reviewer instructions/demo account.
- Test login/session persistence, admin/tester flows, navigation, external links, uploads,
  downloads, network loss/recovery, and supported Android device sizes.
- Review each store's current policies immediately before submission.

## Important

The remote-origin configuration is a compatibility bridge for this server-rendered site,
not evidence that the app meets any store's minimum-functionality policy. Store acceptance
is decided by each store and cannot be guaranteed.

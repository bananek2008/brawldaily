import { betterAuth } from 'better-auth'
import { multiSession } from 'better-auth/plugins'
import { pool } from '@/lib/db'

export const auth = betterAuth({
  plugins: [multiSession({ maximumSessions: 2 })],
  database: pool,
  baseURL: process.env.BETTER_AUTH_URL ?? (process.env.NODE_ENV === 'development' ? process.env.V0_RUNTIME_URL : undefined),
  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
  },
  trustedOrigins: async (request) => [
    ...(request ? [new URL(request.url).origin] : []),
    ...(process.env.NODE_ENV === 'development'
      ? [
          'http://localhost:3000',
          ...(process.env.V0_RUNTIME_URL ? [process.env.V0_RUNTIME_URL] : []),
          ...(process.env.V0_DEV_APP_URL ? [process.env.V0_DEV_APP_URL] : []),
          ...(process.env.V0_BUILD_URL ? [process.env.V0_BUILD_URL] : []),
          ...(process.env.V0_SANDBOX_URL ? [process.env.V0_SANDBOX_URL] : []),
        ]
      : []),
    ...(process.env.NODE_ENV === 'production'
      ? [
          ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []),
          ...(process.env.VERCEL_PROJECT_PRODUCTION_URL
            ? [`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`]
            : []),
        ]
      : []),
  ],
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
  },
  advanced: {
    // WebView APKs (FreeWebToApk) treat the session cookie as cross-site; SameSite=None + Secure keeps it.
    defaultCookieAttributes: {
      sameSite: 'none' as const,
      secure: true,
    },
  },
})

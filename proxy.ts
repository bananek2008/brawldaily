import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { pool } from '@/lib/db'
import { ensureTesterSchema, isAdminEmail } from '@/lib/server/session'

const RELEASE_AT = Date.parse('2027-01-01T00:00:00+01:00')

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname
  const beforeLaunch = Date.now() < RELEASE_AT

  // Keep the authenticated API online for the native Android client while
  // hiding the legacy browser application when API-only rollout is enabled.
  if (process.env.BRAWLDAILY_API_ONLY === '1' && !path.startsWith('/api/')) {
    return new NextResponse(null, { status: 404 })
  }

  if (beforeLaunch && path === '/sign-up') {
    return NextResponse.redirect(new URL('/sign-in', request.url))
  }

  const publicAuth = path === '/sign-in' || path === '/admin/login' || path.startsWith('/api/auth/')
  const meEndpoint = path === '/api/me'
  // The signing route authenticates the GitHub Actions OIDC JWT itself.
  // It must bypass the app's prelaunch session gate or CI cannot obtain the
  // protected keystore before the public app launch date.
  const oidcSigningEndpoint =
    path === '/api/internal/android-signing' && request.method === 'POST'
  if (publicAuth || meEndpoint || oidcSigningEndpoint) return NextResponse.next()

  const current = await auth.api.getSession({ headers: request.headers })
  if (!current?.user) {
    if (!beforeLaunch) return NextResponse.next()
    if (path.startsWith('/api/')) return NextResponse.json({ error: 'prelaunch_login_required' }, { status: 401 })
    return NextResponse.redirect(new URL('/sign-in', request.url))
  }

  const admin = isAdminEmail(current.user.email)
  await ensureTesterSchema()
  const tester = await pool.query('SELECT 1 FROM tester_accounts WHERE user_id=$1', [current.user.id])
  const isTester = Boolean(tester.rowCount)

  if (beforeLaunch && !admin && !isTester) {
    if (path.startsWith('/api/')) return NextResponse.json({ error: 'prelaunch_access_restricted' }, { status: 403 })
    return NextResponse.redirect(new URL('/sign-in', request.url))
  }

  if (!beforeLaunch && isTester && path.startsWith('/api/') &&
      !['GET', 'HEAD', 'OPTIONS'].includes(request.method) &&
      path !== '/api/tester/password') {
    return NextResponse.json({ error: 'tester_read_only' }, { status: 403 })
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest).*)'],
}

import 'server-only'
import { getUser, isPrelaunch, isTesterUser, type SessionUser } from './session'

export const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })

export function withUser<A extends unknown[]>(fn: (user: SessionUser, req: Request, ...rest: A) => Promise<Response>) {
  return async (req: Request, ...rest: A) => {
    const user = await getUser()
    if (!user) return json({ error: 'auth' }, 401)
    if (!isPrelaunch() && !['GET','HEAD','OPTIONS'].includes(req.method)) {
      const tester = await isTesterUser(user.id)
      if (tester.tester) return json({ error: 'tester_read_only' }, 403)
    }
    try { return await fn(user, req, ...rest) }
    catch (e) { console.error('[api] unhandled', e); return json({ error: 'server' }, 500) }
  }
}

export async function body<T = Record<string, unknown>>(req: Request): Promise<T> {
  const user = await getUser()
  if (user && !isPrelaunch()) {
    const tester = await isTesterUser(user.id)
    if (tester.tester) throw new Error('tester_read_only')
  }
  return (await req.json().catch(() => ({}))) as T
}

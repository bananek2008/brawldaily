import { pool } from '@/lib/db'
import { withUser } from '@/lib/server/api'

export const GET = withUser(async (user) => {
  const q = (sql: string) => pool.query(sql, [user.id]).then((r) => r.rows)
  const data = {
    exportedAt: new Date().toISOString(),
    user: { id: user.id, name: user.name, email: user.email },
    profile: await q('SELECT * FROM profiles WHERE user_id=$1'),
    linkedAccount: await q('SELECT tag, name, trophies, "expLevel", "clubName", status, "linkedAt" FROM linked_accounts WHERE "userId"=$1'),
    ledger: await q('SELECT * FROM bc_ledger WHERE user_id=$1 ORDER BY id'),
    missionClaims: await q('SELECT * FROM mission_claims WHERE user_id=$1'),
    achievements: await q('SELECT * FROM user_achievements WHERE user_id=$1'),
    snapshots: await q('SELECT * FROM snapshots WHERE user_id=$1 ORDER BY id'),
    battles: await q('SELECT * FROM battles WHERE user_id=$1'),
    favorites: await q('SELECT * FROM favorites WHERE user_id=$1'),
    friendships: await q('SELECT * FROM friendships WHERE requester=$1 OR addressee=$1'),
    reports: await q('SELECT * FROM reports WHERE reporter=$1'),
  }
  return new Response(JSON.stringify(data, null, 2), {
    headers: { 'Content-Type': 'application/json', 'Content-Disposition': 'attachment; filename="brawldaily-export.json"', 'Cache-Control': 'no-store' },
  })
})

'use client'

import { useState } from 'react'
import { authClient } from '@/lib/auth-client'
import { AuthGate } from './auth-gate'
import { Card } from './ui-bits'
import { CustomSelect } from './custom-select'
import { refreshAll, send } from './use-api'

const VIS = [['public', 'Wszyscy'], ['friends', 'Tylko znajomi'], ['private', 'Tylko ja']]
const ERR: Record<string, string> = {
  username_format: 'Nazwa: 3–20 znaków, małe litery, cyfry i podkreślnik.',
  username_taken: 'Ta nazwa jest zajęta.',
  username_cooldown: 'Nazwę użytkownika można zmieniać raz na 14 dni.',
  display_name: 'Nazwa wyświetlana: 2–40 znaków.',
  bio: 'Opis może mieć do 200 znaków.',
}

function Inner({ me }: { me: any }) {
  const p = me.profile
  const [f, setF] = useState({ username: p.username, displayName: p.display_name, bio: p.bio, visProfile: p.vis_profile, visBc: p.vis_bc, visStats: p.vis_stats, visAchievements: p.vis_achievements })
  const [note, setNote] = useState('')
  const [confirm, setConfirm] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [passwordNote, setPasswordNote] = useState('')
  const input = 'h-12 w-full rounded-2xl border border-input bg-background px-4 outline-none focus-visible:ring-2 focus-visible:ring-ring'
  const sel = (k: keyof typeof f, label: string) => (
    <label className="flex flex-col gap-1 text-sm font-semibold">{label}
      <CustomSelect value={String(f[k])} onChange={(value) => setF({ ...f, [k]: value })} options={VIS.map(([value, label]) => ({ value, label }))} ariaLabel={label} className={input} />
    </label>
  )
  return (
    <div className="flex flex-col gap-4">
      {me.mustChangePassword && <Card className="border-accent/60">
        <h2 className="font-heading text-lg font-semibold">Ustaw własne hasło testera</h2>
        <p className="mt-1 text-sm text-muted-foreground">To konto zostało utworzone z hasłem tymczasowym. Zmień je przed rozpoczęciem testów.</p>
        <form className="mt-3 flex flex-col gap-3" onSubmit={async (e) => {
          e.preventDefault()
          setPasswordNote('')
          const changed = await authClient.changePassword({ currentPassword, newPassword })
          if (changed.error) { setPasswordNote('Nie udało się zmienić hasła. Sprawdź hasło tymczasowe.'); return }
          const marked = await send('/api/tester/password', 'POST', { changed: true })
          setPasswordNote(marked.ok ? 'Hasło zostało zmienione.' : 'Hasło zmieniono, ale nie udało się zaktualizować statusu.')
          if (marked.ok) location.reload()
        }}>
          <input required type="password" autoComplete="current-password" placeholder="Hasło tymczasowe" value={currentPassword} onChange={e=>setCurrentPassword(e.target.value)} className={input}/>
          <input required minLength={10} type="password" autoComplete="new-password" placeholder="Nowe hasło (min. 10 znaków)" value={newPassword} onChange={e=>setNewPassword(e.target.value)} className={input}/>
          <button className="min-h-11 rounded-xl bg-primary px-4 font-bold text-primary-foreground">Zmień hasło</button>
          {passwordNote && <p role="status" className="text-sm">{passwordNote}</p>}
        </form>
      </Card>}
      <Card>
        <h2 className="mb-3 font-heading text-lg font-semibold">Profil i prywatność</h2>
        <form className="flex flex-col gap-3" onSubmit={async (e) => {
          e.preventDefault()
          const r = await send<any>('/api/profile', 'PATCH', f)
          setNote(r.ok ? 'Zapisano.' : (ERR[r.data.error] ?? 'Nie udało się zapisać.'))
          refreshAll()
        }}>
          <label className="flex flex-col gap-1 text-sm font-semibold">Nazwa użytkownika<input className={input} value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} autoCapitalize="none" /></label>
          <label className="flex flex-col gap-1 text-sm font-semibold">Nazwa wyświetlana<input className={input} value={f.displayName} onChange={(e) => setF({ ...f, displayName: e.target.value })} /></label>
          <label className="flex flex-col gap-1 text-sm font-semibold">Opis<textarea rows={3} maxLength={200} className="w-full rounded-2xl border border-input bg-background px-4 py-3 outline-none focus-visible:ring-2 focus-visible:ring-ring" value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} /></label>
          <div className="grid gap-3 sm:grid-cols-2">
            {sel('visProfile', 'Widoczność profilu')}{sel('visBc', 'Widoczność salda BC')}{sel('visStats', 'Widoczność statystyk konta')}{sel('visAchievements', 'Widoczność osiągnięć')}
          </div>
          <button className="min-h-12 rounded-2xl bg-primary px-5 font-bold text-primary-foreground">Zapisz</button>
          <p role="status" className="text-sm text-muted-foreground">{note || 'Profil „Tylko ja” jest ukryty w rankingach i wyszukiwaniu.'}</p>
        </form>
      </Card>
      <Card className="flex flex-col gap-3">
        <h2 className="font-heading text-lg font-semibold">Twoje dane</h2>
        <a href="/api/export" className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-secondary px-5 font-bold">Pobierz eksport danych (JSON)</a>
        <button onClick={async () => { await authClient.signOut(); location.href = '/' }} className="min-h-12 rounded-2xl bg-secondary px-5 font-bold">Wyloguj</button>
      </Card>
      <Card className="flex flex-col gap-3 border-destructive/50">
        <h2 className="font-heading text-lg font-semibold text-destructive">Usuń konto</h2>
        <p className="text-sm text-muted-foreground">Trwale usuwa konto, saldo, historię, znajomych i połączony tag. Tej operacji nie można cofnąć. Wpisz swój e-mail ({me.user.email}), aby potwierdzić.</p>
        <input className={input} value={confirm} onChange={(e) => setConfirm(e.target.value)} aria-label="Potwierdź e-mailem" />
        <button disabled={confirm !== me.user.email} onClick={async () => { const r = await send('/api/account', 'DELETE', { confirm }); if (r.ok) location.href = '/' }} className="min-h-12 rounded-2xl bg-destructive px-5 font-bold text-white disabled:opacity-40">Usuń konto na stałe</button>
      </Card>
    </div>
  )
}

export function AccountSettings() {
  return <AuthGate reason="Zaloguj się, aby zarządzać profilem, prywatnością i danymi.">{(me) => <Inner me={me} />}</AuthGate>
}

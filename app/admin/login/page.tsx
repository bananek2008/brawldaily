import { redirect } from 'next/navigation'

export const metadata = { title: 'Panel administratora', robots: { index: false } }

export default function AdminLoginRedirect() {
  redirect('/admin')
}

// /atur-ulang-kata-sandi?token=… — dibuka dari tautan pemulihan. Better Auth mengarahkan
// /api/auth/reset-password/:token ke sini dengan ?token= (sah) atau ?error=INVALID_TOKEN
// (kedaluwarsa / sudah dipakai / tidak dikenal). Setelah sandi baru tersimpan, Better Auth
// menghapus semua sesi lama akun itu (revokeSessionsOnPasswordReset), lalu guru diarahkan ke /masuk.
import { Link, createFileRoute, useRouter } from '@tanstack/react-router'
import { Ikon } from '#/components/Ikon'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { AuthCard } from '#/components/AuthCard'
import { Field, FormError, SubmitButton } from '#/components/FormField'
import { PASSWORD_MIN, authClient, authErrorMessage, validateNewPassword } from '#/lib/auth-client'

interface Search {
  token?: string
  error?: string
}

export const Route = createFileRoute('/atur-ulang-kata-sandi')({
  validateSearch: (s: Record<string, unknown>): Search => ({
    ...(typeof s.token === 'string' && s.token ? { token: s.token } : {}),
    ...(typeof s.error === 'string' && s.error ? { error: s.error } : {}),
  }),
  head: () => ({
    meta: [
      { title: 'Atur Ulang Kata Sandi' },
      // Token ada di alamat: jangan ikut terkirim sebagai Referer ke situs lain.
      { name: 'referrer', content: 'no-referrer' },
    ],
  }),
  component: AturUlangPage,
})

function KembaliMasuk() {
  return (
    <p className="mt-4 text-center text-sm">
      <Link to="/masuk" className="font-semibold text-tautan hover:underline">
        <Ikon nama="panahKiri" className="mr-1 h-4 w-4 align-[-3px]" />Kembali ke halaman masuk
      </Link>
    </p>
  )
}

function AturUlangPage() {
  const search = Route.useSearch()
  const router = useRouter()
  const [password, setPassword] = useState('')
  const [ulang, setUlang] = useState('')
  const [errors, setErrors] = useState<{ password?: string; ulang?: string }>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [tidakBerlaku, setTidakBerlaku] = useState(!search.token || !!search.error)

  if (tidakBerlaku) return <TautanTidakBerlaku />

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const next: typeof errors = {}
    const pErr = validateNewPassword(password)
    if (pErr) next.password = pErr
    if (ulang === '') next.ulang = 'Ulangi kata sandi baru.'
    else if (ulang !== password) next.ulang = 'Kedua kata sandi tidak sama. Ketik ulang dengan teliti.'
    setErrors(next)
    setFormError(null)
    if (Object.keys(next).length > 0) return

    setBusy(true)
    try {
      const { error } = await authClient.resetPassword({ newPassword: password, token: search.token! })
      if (error) {
        if (error.code === 'INVALID_TOKEN' || error.code === 'USER_NOT_FOUND') setTidakBerlaku(true)
        else if (error.code?.startsWith('PASSWORD_')) setErrors({ password: authErrorMessage(error) })
        else setFormError(authErrorMessage(error))
        return
      }
      // Sesi lama sudah dihapus server; segarkan status login lalu ke halaman masuk.
      await router.invalidate()
      await router.navigate({ to: '/masuk', search: { sandi: 'diperbarui' }, replace: true })
    } catch {
      setFormError('Kata sandi belum tersimpan. Periksa koneksi internet lalu coba lagi.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthCard title="Buat kata sandi baru" subtitle="Setelah disimpan, semua perangkat yang masih masuk akan dikeluarkan.">
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <FormError message={formError} />
        <Field
          id="password"
          label="Kata sandi baru"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
          hint={`Minimal ${PASSWORD_MIN} karakter.`}
        />
        <Field
          id="ulang"
          label="Ulangi kata sandi baru"
          type="password"
          autoComplete="new-password"
          value={ulang}
          onChange={(e) => setUlang(e.target.value)}
          error={errors.ulang}
        />
        <SubmitButton busy={busy} busyText="Menyimpan…">
          Simpan kata sandi baru
        </SubmitButton>
      </form>
      <KembaliMasuk />
    </AuthCard>
  )
}

function TautanTidakBerlaku() {
  return (
    <AuthCard title="Tautan tidak berlaku" subtitle="Tautan pemulihan ini tidak bisa dipakai lagi.">
      <div role="alert" className="rounded-lg border-l-4 border-emas bg-sorot px-4 py-3 text-sm text-teks">
        Tautan sudah kedaluwarsa (berlaku 60 menit), sudah pernah dipakai, atau tidak lengkap. Minta tautan baru untuk
        mengatur ulang kata sandi.
      </div>
      <Link
        to="/lupa-kata-sandi"
        className="mt-4 flex w-full items-center justify-center rounded-lg bg-aksen px-4 py-2.5 font-semibold text-aksen-teks hover:bg-aksen-hover"
      >
        Minta tautan baru
      </Link>
      <KembaliMasuk />
    </AuthCard>
  )
}

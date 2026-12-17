// /masuk — guru masuk dengan ID anggota + kata sandi. Akun dari sebelum ada ID anggota masih bisa
// memakai username atau email (user.login_requires_id, lihat #/server/auth).
import { Link, createFileRoute, redirect, useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { AuthCard } from '#/components/AuthCard'
import { Field, FormError, SubmitButton } from '#/components/FormField'
import { authClient, authErrorMessage, safeRedirect } from '#/lib/auth-client'
import { bacaIdAnggota } from '#/lib/id-anggota'
import { mulaiMemuatAwal, selesaiMemuatAwal } from '#/lib/memuat-awal'
import { seo } from '#/lib/seo'
import { getCurrentTeacher } from '#/lib/session'

export const Route = createFileRoute('/masuk')({
  // ?sandi=diperbarui → datang dari /atur-ulang-kata-sandi setelah kata sandi baru tersimpan.
  validateSearch: (s: Record<string, unknown>): { redirect?: string; sandi?: 'diperbarui' } => ({
    ...(typeof s.redirect === 'string' ? { redirect: s.redirect } : {}),
    ...(s.sandi === 'diperbarui' ? { sandi: 'diperbarui' as const } : {}),
  }),
  beforeLoad: async ({ search }) => {
    if (await getCurrentTeacher()) throw redirect({ href: safeRedirect(search.redirect) })
  },
  head: () => ({ meta: seo({
      judul: 'Masuk',
      deskripsi: 'Masuk ke Belajar Yuk!! untuk mencatat setoran murid serta melihat progres dan rekapnya.',
    }) }),
  component: MasukPage,
})

function MasukPage() {
  const search = Route.useSearch()
  const router = useRouter()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<{ identifier?: string; password?: string }>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const id = identifier.trim()
    const next: typeof errors = {}
    if (id === '') next.identifier = 'ID anggota wajib diisi.'
    if (password === '') next.password = 'Kata sandi wajib diisi.'
    setErrors(next)
    setFormError(null)
    if (Object.keys(next).length > 0) return

    setBusy(true)
    const isEmail = id.includes('@')
    const { error } = isEmail
      ? await authClient.signIn.email({ email: id, password })
      : await authClient.signIn.username({ username: id.toLowerCase(), password })
    if (error) {
      // Untuk salah ketik username/email/sandi, pesannya sengaja umum agar tidak membocorkan akun mana yang ada.
      // Kunci akun didahulukan: respons kunci dari percobaan ke-3 tetap berstatus 401 (lihat #/server/auth).
      const locked = error.code?.startsWith('ACCOUNT_LOCKED_') ?? false
      const credentialError =
        !locked &&
        (error.status === 401 ||
        ['INVALID_USERNAME_OR_PASSWORD', 'INVALID_EMAIL_OR_PASSWORD', 'INVALID_USERNAME', 'USERNAME_TOO_SHORT', 'USERNAME_TOO_LONG', 'INVALID_EMAIL'].includes(error.code ?? ''))
      setFormError(
        credentialError
          ? bacaIdAnggota(id)
            ? 'ID anggota atau kata sandi salah.'
            : 'Gagal masuk. Gunakan ID anggota Anda, lalu periksa kata sandinya.'
          : authErrorMessage(error),
      )
      setBusy(false)
      return
    }
    // Logo di tengah layar selama sesi diperiksa & data awal dimuat (tampil bila > 300 ms).
    // Layar ini ditutup sendiri oleh LayarMemuatAwal begitu halaman tujuan siap.
    mulaiMemuatAwal()
    try {
      await router.invalidate()
      await router.navigate({ href: safeRedirect(search.redirect), replace: true })
    } catch {
      selesaiMemuatAwal()
    }
  }

  return (
    <AuthCard title="Masuk" subtitle="Masuk untuk mencatat setoran murid." hias>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {search.sandi === 'diperbarui' && !formError && (
          <p role="status" className="pesan bg-info">
            Kata sandi berhasil diperbarui. Silakan masuk dengan kata sandi baru.
          </p>
        )}
        <FormError message={formError} />
        <Field
          id="identifier"
          label="ID anggota"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          error={errors.identifier}
          hint="Contoh: 4827-0042. Akun lama masih bisa memakai username atau email."
        />
        <Field
          id="password"
          label="Kata sandi"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
        />
        <p className="-mt-2 text-xs text-redup">Demi keamanan, akun dikunci setelah 3 kali salah kata sandi.</p>
        <p className="-mt-2 text-right text-sm">
          <Link to="/lupa-kata-sandi" className="font-semibold text-tautan hover:underline">
            Lupa ID atau kata sandi?
          </Link>
        </p>
        <SubmitButton busy={busy} busyText="Memeriksa…">
          Masuk
        </SubmitButton>
      </form>
      <div className="mt-5 flex items-center gap-3 text-xs text-redup" aria-hidden="true">
        <span className="h-px flex-1 bg-garis" />
        atau
        <span className="h-px flex-1 bg-garis" />
      </div>
      <p className="mt-3 text-center text-sm text-redup">Belum punya akun guru?</p>
      <Link
        to="/daftar"
        search={search.redirect ? { redirect: search.redirect } : {}}
        className="mt-2 flex w-full items-center justify-center rounded-lg border border-garis-kuat px-4 py-2.5 font-semibold text-teks hover:bg-permukaan"
      >
        Daftar akun baru
      </Link>
    </AuthCard>
  )
}

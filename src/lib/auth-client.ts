// Klien Better Auth untuk browser. Endpoint-nya di /api/auth/* (src/routes/api/auth/$.ts),
// satu origin dengan aplikasi sehingga cookie sesi terkirim otomatis.
import { createAuthClient } from 'better-auth/react'
import { usernameClient } from 'better-auth/client/plugins'

export const authClient = createAuthClient({
  plugins: [usernameClient()],
})

// ---------------------------------------------------------------------------
// Aturan & pesan (dipakai halaman daftar dan masuk)
// ---------------------------------------------------------------------------
export const USERNAME_RE = /^[a-z0-9_]{3,20}$/
export const PASSWORD_MIN = 8
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateEmail(v: string): string | null {
  if (v === '') return 'Email wajib diisi.'
  if (v.length > 254 || !EMAIL_RE.test(v)) return 'Format email tidak valid. Contoh: nama@contoh.com'
  return null
}

/** Kata sandi baru — aturan sama dengan pendaftaran (minimal PASSWORD_MIN karakter). */
export function validateNewPassword(v: string): string | null {
  if (v === '') return 'Kata sandi baru wajib diisi.'
  if (v.length < PASSWORD_MIN) return `Kata sandi terlalu pendek — minimal ${PASSWORD_MIN} karakter.`
  if (v.length > 128) return 'Kata sandi terlalu panjang — maksimal 128 karakter.'
  return null
}

/** Hanya izinkan redirect ke path internal (cegah open redirect ke situs lain). */
export function safeRedirect(v: unknown): string {
  return typeof v === 'string' && v.startsWith('/') && !v.startsWith('//') ? v : '/'
}

export function validateUsername(v: string): string | null {
  if (v === '') return 'Username wajib diisi.'
  if (v.length < 3 || v.length > 20) return 'Username harus 3–20 karakter.'
  if (!USERNAME_RE.test(v)) return 'Username hanya boleh huruf kecil, angka, dan garis bawah (_).'
  return null
}

/** Terjemahkan kode error Better Auth menjadi pesan bahasa Indonesia. */
export function authErrorMessage(err: { code?: string; status?: number } | null | undefined): string {
  switch (err?.code) {
    case 'USERNAME_IS_ALREADY_TAKEN':
      return 'Username sudah dipakai.'
    case 'USER_ALREADY_EXISTS':
    case 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL':
      return 'Email sudah terdaftar.'
    case 'INVALID_USERNAME_OR_PASSWORD':
      return 'Username atau kata sandi salah.'
    case 'INVALID_EMAIL_OR_PASSWORD':
      return 'Email atau kata sandi salah.'
    case 'USERNAME_TOO_SHORT':
    case 'USERNAME_TOO_LONG':
      return 'Username harus 3–20 karakter.'
    case 'INVALID_USERNAME':
      return 'Username hanya boleh huruf kecil, angka, dan garis bawah (_).'
    case 'INVALID_EMAIL':
      return 'Format email tidak valid.'
    case 'PASSWORD_TOO_SHORT':
      return `Kata sandi minimal ${PASSWORD_MIN} karakter.`
    case 'PASSWORD_TOO_LONG':
      return 'Kata sandi terlalu panjang.'
  }
  if (err?.status === 429) return 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.'
  return 'Terjadi kesalahan. Periksa koneksi lalu coba lagi.'
}

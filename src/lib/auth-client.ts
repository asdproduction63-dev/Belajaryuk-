// Klien Better Auth untuk browser. Endpoint-nya di /api/auth/* (src/routes/api/auth/$.ts),
// satu origin dengan aplikasi sehingga cookie sesi terkirim otomatis.
import { createAuthClient } from 'better-auth/react'
import { inferAdditionalFields, phoneNumberClient, usernameClient } from 'better-auth/client/plugins'
import { PASSWORD_MIN } from '#/lib/aturan-sandi'
import { miripIdAnggota } from '#/lib/id-anggota'

export const authClient = createAuthClient({
  plugins: [
    usernameClient(),
    phoneNumberClient(),
    inferAdditionalFields({ user: { memberId: { type: 'string', required: false, input: false } } }),
  ],
})

// ---------------------------------------------------------------------------
// Aturan & pesan (dipakai halaman daftar dan masuk)
// ---------------------------------------------------------------------------
export const USERNAME_RE = /^[a-z0-9_]{3,20}$/
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateEmail(v: string): string | null {
  if (v === '') return 'Email wajib diisi.'
  if (v.length > 254 || !EMAIL_RE.test(v)) return 'Format email tidak valid. Contoh: nama@contoh.com'
  return null
}

// ---------------------------------------------------------------------------
// Nomor WhatsApp
// ---------------------------------------------------------------------------

/**
 * Ubah nomor ketikan guru ke format simpanan 628…: buang spasi/tanda hubung/titik/kurung,
 * lalu "+62…" / "62…" / "08…" / "8…" → "628…". Hasil belum tentu valid; cek dengan validateNomorWa.
 */
export function normalisasiNomorWa(v: string): string {
  const d = v.replace(/[\s.\-()]/g, '').replace(/^\+/, '')
  if (d.startsWith('62')) return d
  if (d.startsWith('0')) return `62${d.slice(1)}`
  if (d.startsWith('8')) return `62${d}`
  return d
}

export function validateNomorWa(v: string): string | null {
  if (v.trim() === '') return 'Nomor WhatsApp wajib diisi.'
  if (!/^628\d{7,12}$/.test(normalisasiNomorWa(v)))
    return 'Nomor WhatsApp tidak valid. Contoh: 0812 3456 7890'
  return null
}

/** Tampilan nomor simpanan untuk dibaca, mis. 6281234567890 → 0812-3456-7890. */
export function tampilNomorWa(nomor: string): string {
  const lokal = nomor.startsWith('62') ? `0${nomor.slice(2)}` : nomor
  return lokal.replace(/^(\d{4})(\d{4})(\d+)$/, '$1-$2-$3')
}

export const validateKodeOtp = (v: string): string | null =>
  /^\d{6}$/.test(v.trim()) ? null : 'Masukkan 6 angka kode dari WhatsApp.'

/** Hanya izinkan redirect ke path internal (cegah open redirect ke situs lain). */
export function safeRedirect(v: unknown): string {
  return typeof v === 'string' && v.startsWith('/') && !v.startsWith('//') ? v : '/'
}

export function validateUsername(v: string): string | null {
  if (v === '') return 'Username wajib diisi.'
  if (v.length < 3 || v.length > 20) return 'Username harus 3–20 karakter.'
  if (!USERNAME_RE.test(v)) return 'Username hanya boleh huruf kecil, angka, dan garis bawah (_).'
  if (miripIdAnggota(v)) return 'Username tidak boleh berupa 8–10 angka saja.'
  return null
}

/** Terjemahkan kode error Better Auth menjadi pesan bahasa Indonesia. */
export function authErrorMessage(err: { code?: string; status?: number; message?: string } | null | undefined): string {
  switch (err?.code) {
    case 'ACCOUNT_LOCKED_TEMPORARY':
      // Pesan server memuat sisa menit kunci.
      return err.message || 'Kata sandi salah 3 kali. Akun dikunci sementara, coba lagi beberapa menit lagi.'
    case 'WA_QUOTA_EXCEEDED':
      // Pesan server menyebut alasan & lama menunggu.
      return err.message || 'Terlalu banyak permintaan kode. Coba lagi nanti.'
    case 'ACCOUNT_LOCKED_ADMIN':
      return 'Akun ini dikunci karena kata sandi salah berkali-kali. Hubungi admin untuk membukanya.'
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
    case 'USERNAME_LIKE_MEMBER_ID':
      return 'Username tidak boleh berupa 8–10 angka saja.'
    case 'INVALID_EMAIL':
      return 'Format email tidak valid.'
    case 'PASSWORD_TOO_SHORT':
      return `Kata sandi minimal ${PASSWORD_MIN} karakter.`
    case 'PASSWORD_TOO_WEAK':
      return 'Kata sandi harus memuat huruf besar, huruf kecil, dan angka.'
    case 'PASSWORD_TOO_LONG':
      return 'Kata sandi terlalu panjang.'
    case 'INVALID_OTP':
      return 'Kode salah. Periksa lagi pesan WhatsApp Anda.'
    case 'OTP_EXPIRED':
    case 'OTP_NOT_FOUND':
      return 'Kode sudah tidak berlaku. Minta kode baru.'
    case 'TOO_MANY_ATTEMPTS':
      return 'Kode salah 3 kali, jadi kode itu sudah hangus. Minta kode baru.'
    case 'PHONE_NUMBER_EXIST':
      return 'Nomor WhatsApp ini sudah dipakai akun lain.'
    case 'INVALID_PHONE_NUMBER':
      return 'Nomor WhatsApp tidak valid. Contoh: 0812 3456 7890'
  }
  if (err?.status === 429) return 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.'
  return 'Terjadi kesalahan. Periksa koneksi lalu coba lagi.'
}

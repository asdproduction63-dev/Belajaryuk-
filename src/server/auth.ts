// Konfigurasi Better Auth: akun guru memakai email + kata sandi dan username unik.
// Pemulihan kata sandi memakai fitur bawaan Better Auth (token di tabel `verification`):
// POST /api/auth/request-password-reset → hook sendResetPassword → email (Resend) / log server
// (lihat #/server/email), lalu GET /api/auth/reset-password/:token → /atur-ulang-kata-sandi,
// lalu POST /api/auth/reset-password. Kata sandi tetap di-hash bawaan Better Auth (tabel account).
import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { username } from 'better-auth/plugins'
import { tanstackStartCookies } from 'better-auth/tanstack-start'
import { db } from '#/server/db'
import { sendPasswordResetEmail } from '#/server/email'
import * as schema from '#/server/schema'

/** Masa berlaku tautan pemulihan kata sandi. */
export const RESET_PASSWORD_EXPIRES_MINUTES = 60

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: 'pg', schema }),
  // Sesi disalin ke cookie bertanda tangan selama 5 menit, jadi cek login di setiap pindah halaman
  // (beforeLoad + loader) tidak perlu bertanya ke database (Neon jauh: ±300 ms per query).
  // Konsekuensi: sesi yang dicabut dari perangkat lain (mis. setelah reset sandi) baru ikut
  // berakhir di perangkat ini paling lambat 5 menit kemudian. Keluar di perangkat ini tetap seketika.
  session: {
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60, // detik
    },
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    resetPasswordTokenExpiresIn: RESET_PASSWORD_EXPIRES_MINUTES * 60, // detik
    // Setelah sandi baru tersimpan, semua sesi login lama akun itu dihapus.
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      // Sengaja TIDAK ditunggu: Better Auth hanya memanggil hook ini bila email terdaftar, jadi
      // menunggu pengiriman akan membuat waktu respons berbeda dan membocorkan akun mana yang ada.
      // sendPasswordResetEmail tidak pernah melempar error (kegagalan dicatat di log server).
      void sendPasswordResetEmail({
        to: user.email,
        name: (user as { username?: string | null }).username ?? null,
        url,
        expiresInMinutes: RESET_PASSWORD_EXPIRES_MINUTES,
      })
    },
  },
  plugins: [
    username({
      // Aturan username guru: huruf kecil, angka, garis bawah; 3–20 karakter.
      // Keunikan dijaga constraint UNIQUE kolom user.username.
      minUsernameLength: 3,
      maxUsernameLength: 20,
      usernameValidator: (value) => /^[a-z0-9_]+$/.test(value),
    }),
    // Harus paling akhir: meneruskan cookie yang diperbarui Better Auth (termasuk cookie cache sesi
    // di atas) ketika getSession dipanggil dari server function / loader TanStack Start.
    tanstackStartCookies(),
  ],
})

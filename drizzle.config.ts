// Konfigurasi drizzle-kit untuk migrasi; memakai koneksi unpooled (langsung) ke Neon.
import { defineConfig } from 'drizzle-kit'

const url = process.env.DATABASE_URL_UNPOOLED
if (!url) {
  throw new Error('DATABASE_URL_UNPOOLED belum diatur.')
}

export default defineConfig({
  schema: './src/server/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: { url },
  // Hanya kelola tabel milik app; tabel lain di database (mis. contoh bawaan Neon) dibiarkan.
  tablesFilter: ['user', 'session', 'account', 'verification', 'students', 'sessions', 'settings', 'rate_limit', 'wa_otp_log'],
})

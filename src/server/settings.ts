// Pengaturan guru (tabel settings) untuk guru yang sedang masuk.
// Satu guru = satu baris: teacher_id UNIQUE di database, dan getOrCreateSettings memakai
// INSERT … ON CONFLICT DO NOTHING sehingga dua permintaan bersamaan pun tidak membuat dua baris.
// teacherId SELALU dari requireSession — tidak pernah dari body, query, atau parameter URL.
import { eq } from 'drizzle-orm'
import type { PengaturanGuru } from '#/lib/pengaturan'
import { DEFAULT_THEME, isTheme, normalizeDisplayName, validateDisplayName } from '#/lib/pengaturan-validation'
import type { Theme } from '#/lib/pengaturan-validation'
import { db } from '#/server/db'
import { HttpError } from '#/server/http'
import { settings, user } from '#/server/schema'

export class SettingsValidationError extends HttpError {
  constructor(public fields: Record<string, string>) {
    super(422, Object.values(fields)[0] ?? 'Data pengaturan tidak valid.')
  }
}

const columns = {
  displayName: settings.displayName,
  theme: settings.theme,
  lastBackupAt: settings.lastBackupAt,
}

/** Ambil pengaturan guru; bila belum ada, buat baris bawaan (tema ikuti sistem, nama kosong). */
export async function getOrCreateSettings(teacherId: string) {
  const [created] = await db
    .insert(settings)
    .values({ teacherId, theme: DEFAULT_THEME })
    .onConflictDoNothing({ target: settings.teacherId })
    .returning(columns)
  if (created) return created
  const [row] = await db.select(columns).from(settings).where(eq(settings.teacherId, teacherId)).limit(1)
  if (!row) throw new HttpError(500, 'Pengaturan guru tidak bisa dibuat.')
  return row
}

/** Pengaturan lengkap untuk halaman/endpoint (username dari akun, hanya untuk ditampilkan). */
export async function getTeacherSettings(teacherId: string): Promise<PengaturanGuru> {
  const [row, [akun]] = await Promise.all([
    getOrCreateSettings(teacherId),
    db
      .select({ username: user.username, memberId: user.memberId, phoneNumber: user.phoneNumber, phoneNumberVerified: user.phoneNumberVerified })
      .from(user)
      .where(eq(user.id, teacherId))
      .limit(1),
  ])
  return {
    displayName: row.displayName,
    theme: row.theme,
    lastBackupAt: row.lastBackupAt?.toISOString() ?? null,
    username: akun?.username ?? null,
    memberId: akun?.memberId ?? null,
    phoneNumber: akun?.phoneNumberVerified ? (akun.phoneNumber ?? null) : null,
  }
}

/** Tema guru TANPA membuat baris (dipakai di setiap navigasi); belum ada baris → bawaan. */
export async function readTheme(teacherId: string): Promise<{ theme: Theme; displayName: string | null }> {
  const [row] = await db
    .select({ theme: settings.theme, displayName: settings.displayName })
    .from(settings)
    .where(eq(settings.teacherId, teacherId))
    .limit(1)
  return { theme: row?.theme ?? DEFAULT_THEME, displayName: row?.displayName ?? null }
}

/** Validasi body PUT profil: { displayName }. Kolom lain (username, email, teacherId) diabaikan. */
export function validateProfileBody(body: Record<string, unknown>): string {
  const err = validateDisplayName(body.displayName)
  if (err) throw new SettingsValidationError({ displayName: err })
  return normalizeDisplayName(body.displayName as string)
}

export function validateThemeBody(body: Record<string, unknown>): Theme {
  if (!isTheme(body.theme)) {
    throw new SettingsValidationError({ theme: 'Pilihan tema tidak dikenal. Pilih Terang, Gelap, atau Ikuti sistem.' })
  }
  return body.theme
}

export async function updateDisplayName(teacherId: string, displayName: string): Promise<PengaturanGuru> {
  await getOrCreateSettings(teacherId)
  await db.update(settings).set({ displayName }).where(eq(settings.teacherId, teacherId))
  return getTeacherSettings(teacherId)
}

export async function updateTheme(teacherId: string, theme: Theme): Promise<PengaturanGuru> {
  await getOrCreateSettings(teacherId)
  await db.update(settings).set({ theme }).where(eq(settings.teacherId, teacherId))
  return getTeacherSettings(teacherId)
}

export async function markBackup(teacherId: string, at: Date): Promise<void> {
  await getOrCreateSettings(teacherId)
  await db.update(settings).set({ lastBackupAt: at }).where(eq(settings.teacherId, teacherId))
}

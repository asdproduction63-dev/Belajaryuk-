// Aturan pengaturan guru yang dipakai bersama klien (form) dan server (endpoint + skema).
// Murni, tanpa impor server — aman masuk bundle browser.

export const THEMES = ['light', 'dark', 'system'] as const
export type Theme = (typeof THEMES)[number]
export const DEFAULT_THEME: Theme = 'system'

export const THEME_LABEL: Record<Theme, string> = {
  light: 'Terang',
  dark: 'Gelap',
  system: 'Ikuti sistem',
}

export const DISPLAY_NAME_MIN = 2
export const DISPLAY_NAME_MAX = 60

export function isTheme(v: unknown): v is Theme {
  return typeof v === 'string' && (THEMES as readonly string[]).includes(v)
}

/** Rapikan nama tampilan: buang spasi di tepi dan rapatkan spasi berulang. */
export function normalizeDisplayName(v: string): string {
  return v.trim().replace(/\s+/g, ' ')
}

/** Pesan kesalahan berbahasa Indonesia, atau null bila nama sudah sah (setelah dinormalkan). */
export function validateDisplayName(v: unknown): string | null {
  if (typeof v !== 'string') return 'Nama tampilan wajib diisi.'
  const name = normalizeDisplayName(v)
  if (name === '') return 'Nama tampilan wajib diisi.'
  if (name.length < DISPLAY_NAME_MIN) return `Nama tampilan minimal ${DISPLAY_NAME_MIN} karakter.`
  if (name.length > DISPLAY_NAME_MAX) return `Nama tampilan maksimal ${DISPLAY_NAME_MAX} karakter.`
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f<>]/.test(name)) return 'Nama tampilan tidak boleh berisi karakter khusus seperti < atau >.'
  return null
}

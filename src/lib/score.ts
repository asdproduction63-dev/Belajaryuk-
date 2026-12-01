// Validasi nilai harian (bacaan & hafalan). Nilai disimpan sebagai teks mentah
// di form agar guru bisa mengetik bebas, lalu divalidasi sebelum disimpan.

export const SCORE_MIN = 0
export const SCORE_MAX = 100
/** Batas panjang catatan kesalahan bacaan & PR (karakter). */
export const SESSION_NOTES_MAX = 2000

export type ScoreResult = { ok: true; value: number } | { ok: false; error: string }

export function validateScore(raw: string): ScoreResult {
  const text = raw.trim().replace(',', '.')
  if (text === '') return { ok: false, error: 'Nilai wajib diisi.' }
  if (!/^-?\d+(\.\d+)?$/.test(text)) return { ok: false, error: 'Nilai harus berupa angka.' }
  const n = Number(text)
  if (!Number.isInteger(n)) return { ok: false, error: 'Gunakan bilangan bulat (tanpa koma).' }
  if (n < SCORE_MIN || n > SCORE_MAX)
    return { ok: false, error: `Nilai harus di antara ${SCORE_MIN}–${SCORE_MAX}.` }
  return { ok: true, value: n }
}

/** Label singkat untuk membantu guru membaca nilai. */
export function scoreLabel(n: number): { text: string; tone: 'good' | 'ok' | 'low' } {
  if (n >= 85) return { text: 'Mumtaz', tone: 'good' }
  if (n >= 70) return { text: 'Jayyid', tone: 'ok' }
  return { text: 'Perlu diulang', tone: 'low' }
}

/**
 * Nilai opsional (mis. tajwid makhraj / hukum bacaan): kosong → null; bila diisi wajib
 * bilangan bulat 0–100. Pesan error menyebut nama kolomnya agar jelas di bawah kolom.
 */
export type OptionalScoreResult = { ok: true; value: number | null } | { ok: false; error: string }

export function validateOptionalScore(raw: string, label: string): OptionalScoreResult {
  const text = raw.trim()
  if (text === '') return { ok: true, value: null }
  if (!/^-?\d+([.,]\d+)?$/.test(text)) return { ok: false, error: `${label} harus berupa angka.` }
  const n = Number(text.replace(',', '.'))
  if (!Number.isInteger(n)) return { ok: false, error: `${label} harus bilangan bulat (tanpa koma).` }
  if (n < SCORE_MIN || n > SCORE_MAX)
    return { ok: false, error: `${label} harus di antara ${SCORE_MIN}–${SCORE_MAX}.` }
  return { ok: true, value: n }
}

/**
 * Nilai tajwid gabungan (kolom `tajwid_score`):
 * - makhraj & hukum terisi → rata-rata keduanya, dibulatkan ke bilangan bulat terdekat (.5 ke atas)
 * - hanya satu terisi      → nilai itu
 * - keduanya kosong        → null
 */
export function combineTajwid(makhraj: number | null, hukum: number | null): number | null {
  if (makhraj !== null && hukum !== null) return Math.round((makhraj + hukum) / 2)
  return makhraj ?? hukum
}

// Validasi nilai harian (bacaan & hafalan). Nilai disimpan sebagai teks mentah
// di form agar guru bisa mengetik bebas, lalu divalidasi sebelum disimpan.

export const SCORE_MIN = 0
export const SCORE_MAX = 100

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

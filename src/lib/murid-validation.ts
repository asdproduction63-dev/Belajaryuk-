// Aturan validasi data murid — satu sumber untuk form (browser) dan API (server).
// Modul murni: tanpa akses database, aman diimpor dari mana saja.

export type StudentField = 'name' | 'level' | 'target' | 'phone' | 'notes'
export type StudentFieldErrors = Partial<Record<StudentField, string>>

export interface StudentInput {
  name: string
  level: string | null
  target: string | null
  phone: string | null
  notes: string | null
}

export const STUDENT_LIMITS = { name: 100, level: 100, target: 200, phone: 20, notes: 1000 } as const

const LABELS: Record<Exclude<StudentField, 'name'>, string> = {
  level: 'Level',
  target: 'Target belajar',
  phone: 'Nomor telepon',
  notes: 'Catatan',
}

// Angka dengan +, spasi, tanda hubung, titik, atau kurung; minimal 6 digit.
const PHONE_CHARS_RE = /^\+?[0-9\s\-().]+$/

export function checkName(v: unknown, errors: StudentFieldErrors): string {
  const name = typeof v === 'string' ? v.trim() : ''
  if (name === '') errors.name = 'Nama murid wajib diisi.'
  else if (name.length > STUDENT_LIMITS.name) errors.name = `Nama murid maksimal ${STUDENT_LIMITS.name} karakter.`
  return name
}

export function checkOptional(
  v: unknown,
  key: Exclude<StudentField, 'name'>,
  errors: StudentFieldErrors,
): string | null {
  if (v === undefined || v === null) return null
  const label = LABELS[key]
  if (typeof v !== 'string') {
    errors[key] = `${label} harus berupa teks.`
    return null
  }
  const t = v.trim()
  if (t === '') return null
  if (t.length > STUDENT_LIMITS[key]) {
    errors[key] = `${label} maksimal ${STUDENT_LIMITS[key]} karakter.`
  } else if (key === 'phone' && (!PHONE_CHARS_RE.test(t) || t.replace(/\D/g, '').length < 6)) {
    errors.phone = 'Nomor telepon hanya boleh berisi angka (boleh diawali +), minimal 6 digit.'
  }
  return t
}

/**
 * Validasi data murid baru. Field lain di `body` (termasuk teacherId/teacher_id/status)
 * sengaja tidak dibaca: pemilik selalu dari sesi, status selalu 'active' saat dibuat.
 */
export function checkNewStudent(body: Record<string, unknown>): { input: StudentInput; errors: StudentFieldErrors } {
  const errors: StudentFieldErrors = {}
  const input: StudentInput = {
    name: checkName(body.name, errors),
    level: checkOptional(body.level, 'level', errors),
    target: checkOptional(body.target, 'target', errors),
    phone: checkOptional(body.phone, 'phone', errors),
    notes: checkOptional(body.notes, 'notes', errors),
  }
  return { input, errors }
}

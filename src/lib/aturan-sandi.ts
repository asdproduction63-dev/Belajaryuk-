// Aturan kata sandi baru (daftar & pemulihan). Dipakai form (petunjuk langsung) dan server (#/server/auth),
// jadi berkas ini tidak boleh mengimpor kode khusus peramban atau khusus server.
export const PASSWORD_MIN = 8
export const PASSWORD_MAX = 128

export const SYARAT_SANDI = [
  { id: 'panjang', label: `Minimal ${PASSWORD_MIN} karakter`, cek: (v: string) => v.length >= PASSWORD_MIN },
  { id: 'huruf', label: 'Ada huruf besar dan huruf kecil', cek: (v: string) => /[a-z]/.test(v) && /[A-Z]/.test(v) },
  { id: 'angka', label: 'Ada angka', cek: (v: string) => /\d/.test(v) },
] as const

export function validateSandiBaru(v: string): string | null {
  if (v === '') return 'Kata sandi wajib diisi.'
  if (v.length > PASSWORD_MAX) return `Kata sandi terlalu panjang, maksimal ${PASSWORD_MAX} karakter.`
  if (!SYARAT_SANDI.every((s) => s.cek(v))) return 'Kata sandi belum memenuhi semua syarat di bawah.'
  return null
}

export function validateUlangSandi(sandi: string, ulang: string): string | null {
  if (ulang === '') return 'Ketik ulang kata sandi.'
  if (ulang !== sandi) return 'Kedua kata sandi tidak sama. Ketik ulang dengan teliti.'
  return null
}

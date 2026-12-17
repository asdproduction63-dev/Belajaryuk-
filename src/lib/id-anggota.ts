// ID anggota: 4 angka acak + nomor anggota, mis. 4827-0042 untuk anggota ke-42. Bagian acaknya membuat
// ID orang lain tidak bisa ditebak hanya dari urutan. Dibuat otomatis oleh trigger database saat akun
// dibuat (drizzle/0007_id_anggota.sql) dan disimpan sebagai angka saja (48270042).
// Nomor anggota minimal 4 angka dan memanjang sendiri setelah 9999.

/** Ketikan di kolom masuk → bentuk simpanan (angka saja); null bila bukan ID anggota. */
export function bacaIdAnggota(v: string): string | null {
  const t = v.trim()
  return /^\d{4}[-. ]?\d{4,6}$/.test(t) ? t.replace(/\D/g, '') : null
}

/** 48270042 → 4827-0042 */
export const tampilIdAnggota = (id: string): string => id.replace(/^(\d{4})(\d{4,})$/, '$1-$2')

/** Username berbentuk ID anggota dilarang, supaya tidak ada yang menempati ID milik orang lain. */
export const miripIdAnggota = (username: string): boolean => /^\d{8,10}$/.test(username.trim())

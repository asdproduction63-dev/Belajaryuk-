// Breakdown aspek setoran: Ziyadah, Murojaah, Tajwid, Tahsin, Bahasa Arab, Persiapan Ulangan.
// Setiap aspek opsional. Cara menilai per aspek (`score`):
// - 'own'    → nilai 0–100 di kolom sendiri + catatan;
// - 'tajwid' → nilai dari makhraj & hukum bacaan (combineTajwid), kolomnya hanya catatan;
// - 'none'   → hanya catatan (Bahasa Arab: bukan penilaian Qur'an; PR memakai kolom PR umum).
// Materi & nilai harian (bacaan, hafalan) diisi di dalam aspek Ziyadah. Setoran tanpa Ziyadah boleh
// tanpa materi & nilai Qur'an asalkan ada isian aspek lain (lihat hasBreakdownContent).
// Daftar ini dipakai bersama oleh form (browser), validasi server, dan tampilan detail sesi.

/** Batas panjang catatan per aspek (karakter). Sama dengan constraint tabel `sessions`. */
export const ASPECT_NOTES_MAX = 500

export type AspectKey = 'ziyadah' | 'murojaah' | 'tajwid' | 'tahsin' | 'arabic' | 'examPrep'

type ScoreField = 'ziyadahScore' | 'murojaahScore' | 'tahsinScore' | 'examPrepScore'
type NotesField = 'ziyadahNotes' | 'murojaahNotes' | 'tajwidNotes' | 'tahsinNotes' | 'arabicNotes' | 'examPrepNotes'

export type AspectDef = {
  key: AspectKey
  label: string
  notesField: NotesField
  placeholder: string
} & ({ score: 'own'; scoreField: ScoreField } | { score: 'tajwid' | 'none'; scoreField: null })

export const ASPECTS: readonly AspectDef[] = [
  {
    key: 'ziyadah',
    label: 'Ziyadah (Hafalan Baru)',
    score: 'own',
    scoreField: 'ziyadahScore',
    notesField: 'ziyadahNotes',
    placeholder: 'Mis. hafalan baru An-Naba 1–10 lancar, ayat 7 perlu diulang.',
  },
  {
    key: 'murojaah',
    label: 'Murojaah',
    score: 'own',
    scoreField: 'murojaahScore',
    notesField: 'murojaahNotes',
    placeholder: 'Mis. An-Naba 1–20 lancar, ayat 31 masih tertukar.',
  },
  {
    key: 'tajwid',
    label: 'Tajwid',
    score: 'tajwid',
    scoreField: null,
    notesField: 'tajwidNotes',
    placeholder: 'Mis. ikhfa sudah benar, idgham bighunnah masih kurang dengung.',
  },
  {
    key: 'tahsin',
    label: 'Tahsin',
    score: 'own',
    scoreField: 'tahsinScore',
    notesField: 'tahsinNotes',
    placeholder: "Mis. huruf 'ain dan hamzah masih tertukar.",
  },
  {
    key: 'arabic',
    label: 'Bahasa Arab',
    score: 'none',
    scoreField: null,
    notesField: 'arabicNotes',
    placeholder: 'Mis. belajar kosakata anggota tubuh, sudah hafal 10 kata.',
  },
  {
    key: 'examPrep',
    label: 'Persiapan Ulangan',
    score: 'own',
    scoreField: 'examPrepScore',
    notesField: 'examPrepNotes',
    placeholder: 'Mis. siap ujian Juz 30, perlu ulang Al-Mutaffifin.',
  },
]

/** Kolom breakdown yang ikut tersimpan di setiap setoran (null = tidak diisi). */
export interface BreakdownFields {
  ziyadahScore: number | null
  ziyadahNotes: string | null
  murojaahScore: number | null
  murojaahNotes: string | null
  tajwidNotes: string | null
  tahsinScore: number | null
  tahsinNotes: string | null
  arabicNotes: string | null
  examPrepScore: number | null
  examPrepNotes: string | null
}

/**
 * Ada isian breakdown (nilai/catatan aspek mana pun, termasuk makhraj/hukum). Setoran "hadir" tanpa
 * materi & nilai Qur'an hanya sah bila ini terpenuhi (sama dengan constraint sessions_hadir_requires_scores).
 */
export function hasBreakdownContent(
  v: BreakdownFields & { tajwidMakhraj: number | null; tajwidHukum: number | null },
): boolean {
  if (v.tajwidMakhraj !== null || v.tajwidHukum !== null) return true
  return ASPECTS.some((a) => v[a.notesField] !== null || (a.scoreField !== null && v[a.scoreField] !== null))
}

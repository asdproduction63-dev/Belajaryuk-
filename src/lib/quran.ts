// Data Al-Qur'an dari API publik equran.id (v2): daftar 114 surah dan isi tiap surah
// (teks Arab, latin, terjemahan Kemenag, audio per ayat dari 6 qari).
// - GET https://equran.id/api/v2/surat        → daftar surah
// - GET https://equran.id/api/v2/surat/{nomor} → satu surah lengkap dengan ayatnya
// Dipanggil dari loader rute (server saat halaman pertama dibuka, peramban saat pindah halaman).
// Teks Al-Qur'an tidak berubah, jadi hasilnya disimpan di memori selama proses berjalan.
// Isi dari API dianggap data luar: deskripsi berisi tag HTML dibersihkan jadi teks biasa,
// tidak pernah dirender sebagai HTML.

const API = 'https://equran.id/api/v2/surat'

export interface RingkasSurah {
  nomor: number
  nama: string // nama Arab
  namaLatin: string
  jumlahAyat: number
  tempatTurun: string
  arti: string
}

export interface Ayat {
  nomorAyat: number
  teksArab: string
  teksLatin: string
  teksIndonesia: string
  /** URL mp3 per qari, kunci "01"–"06" (lihat QARI). */
  audio: Record<string, string>
}

export interface Surah extends RingkasSurah {
  deskripsi: string
  audioFull: Record<string, string>
  ayat: Ayat[]
  suratSelanjutnya: { nomor: number; namaLatin: string } | null
  suratSebelumnya: { nomor: number; namaLatin: string } | null
}

/** Qari yang disediakan equran.id, kunci sesuai field audio. */
export const QARI: { kode: string; nama: string }[] = [
  { kode: '05', nama: 'Misyari Rasyid Al-Afasi' },
  { kode: '01', nama: 'Abdullah Al-Juhany' },
  { kode: '02', nama: 'Abdul Muhsin Al-Qasim' },
  { kode: '03', nama: 'Abdurrahman As-Sudais' },
  { kode: '04', nama: 'Ibrahim Al-Dossari' },
  { kode: '06', nama: 'Yasser Al-Dosari' },
]
export const QARI_BAWAAN = '05'

export class QuranError extends Error {}

async function ambil<T>(url: string): Promise<T> {
  let res: Response
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(15_000) })
  } catch {
    throw new QuranError('Tidak dapat terhubung ke layanan Al-Qur\'an (equran.id). Periksa koneksi lalu coba lagi.')
  }
  const json = (await res.json().catch(() => null)) as { code?: number; data?: T } | null
  if (!res.ok || !json?.data) throw new QuranError(`Layanan Al-Qur'an sedang bermasalah (HTTP ${res.status}). Coba lagi sebentar.`)
  return json.data
}

/** Ubah deskripsi ber-HTML dari API jadi teks biasa. */
function bersihkanHtml(t: string): string {
  return t
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/[ \t]+/g, ' ')
    .trim()
}

const ringkas = (s: RingkasSurah): RingkasSurah => ({
  nomor: s.nomor,
  nama: s.nama,
  namaLatin: s.namaLatin,
  jumlahAyat: s.jumlahAyat,
  tempatTurun: s.tempatTurun,
  arti: s.arti,
})

let daftarCache: Promise<RingkasSurah[]> | null = null
const surahCache = new Map<number, Promise<Surah>>()

/** Daftar 114 surah (tanpa ayat). */
export function muatDaftarSurah(): Promise<RingkasSurah[]> {
  daftarCache ??= ambil<RingkasSurah[]>(API)
    .then((d) => d.map(ringkas))
    .catch((e) => {
      daftarCache = null // jangan simpan kegagalan
      throw e
    })
  return daftarCache
}

/** Satu surah lengkap. Nomor di luar 1–114 → null. */
export function muatSurah(nomor: number): Promise<Surah> | null {
  if (!Number.isInteger(nomor) || nomor < 1 || nomor > 114) return null
  let p = surahCache.get(nomor)
  if (!p) {
    p = ambil<Surah & { suratSelanjutnya: unknown; suratSebelumnya: unknown }>(`${API}/${nomor}`)
      .then((d) => {
        const tetangga = (x: unknown) =>
          x && typeof x === 'object' && 'nomor' in x
            ? { nomor: Number((x as { nomor: number }).nomor), namaLatin: String((x as unknown as { namaLatin: string }).namaLatin) }
            : null
        return {
          ...ringkas(d),
          deskripsi: bersihkanHtml(d.deskripsi ?? ''),
          audioFull: d.audioFull ?? {},
          ayat: (d.ayat ?? []).map((a) => ({
            nomorAyat: a.nomorAyat,
            teksArab: a.teksArab,
            teksLatin: a.teksLatin.trim(),
            teksIndonesia: a.teksIndonesia,
            audio: a.audio ?? {},
          })),
          suratSelanjutnya: tetangga(d.suratSelanjutnya),
          suratSebelumnya: tetangga(d.suratSebelumnya),
        }
      })
      .catch((e) => {
        surahCache.delete(nomor)
        throw e
      })
    surahCache.set(nomor, p)
  }
  return p
}

/** Ringkas teks untuk pencarian: huruf kecil, tanpa tanda baca, huruf ganda dirapatkan
 *  (jadi "yaasin", "Ya-Sin", dan "yasin" sama-sama menemukan Yasin). */
export const ringkasCari = (t: string) =>
  t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]/g, '')
    .replace(/(.)\1+/g, '$1')

/** Saring daftar surah berdasar nomor, nama latin, atau artinya. */
export function cariSurah(daftar: RingkasSurah[], kata: string): RingkasSurah[] {
  const q = ringkasCari(kata)
  if (q === '') return daftar
  // Nomor dicek dari ketikan asli: ringkasCari merapatkan angka kembar ("11" → "1").
  const angka = kata.trim()
  if (/^\d+$/.test(angka)) return daftar.filter((s) => String(s.nomor).startsWith(angka))
  return daftar.filter((s) => ringkasCari(s.namaLatin).includes(q) || ringkasCari(s.arti).includes(q))
}

/** Angka Arab-Indik untuk penanda ayat, mis. 12 → ١٢. */
export const angkaArab = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)])

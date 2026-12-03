// Data & validasi materi setoran: surah (dengan rentang ayat), jilid Iqro, atau
// halaman mushaf. Hasilnya disimpan ke `sessions.material_type` dan
// `sessions.material_detail` (teks yang mudah dibaca guru & orang tua).
import type { MaterialType } from '#/lib/setoran'

export interface Surah {
  number: number
  name: string
  ayat: number
}

const SURAH_RAW = `Al-Fatihah|7;Al-Baqarah|286;Ali 'Imran|200;An-Nisa'|176;Al-Ma'idah|120;Al-An'am|165;Al-A'raf|206;Al-Anfal|75;At-Taubah|129;Yunus|109;Hud|123;Yusuf|111;Ar-Ra'd|43;Ibrahim|52;Al-Hijr|99;An-Nahl|128;Al-Isra'|111;Al-Kahf|110;Maryam|98;Taha|135;Al-Anbiya'|112;Al-Hajj|78;Al-Mu'minun|118;An-Nur|64;Al-Furqan|77;Asy-Syu'ara'|227;An-Naml|93;Al-Qasas|88;Al-'Ankabut|69;Ar-Rum|60;Luqman|34;As-Sajdah|30;Al-Ahzab|73;Saba'|54;Fatir|45;Yasin|83;As-Saffat|182;Sad|88;Az-Zumar|75;Gafir|85;Fussilat|54;Asy-Syura|53;Az-Zukhruf|89;Ad-Dukhan|59;Al-Jasiyah|37;Al-Ahqaf|35;Muhammad|38;Al-Fath|29;Al-Hujurat|18;Qaf|45;Az-Zariyat|60;At-Tur|49;An-Najm|62;Al-Qamar|55;Ar-Rahman|78;Al-Waqi'ah|96;Al-Hadid|29;Al-Mujadilah|22;Al-Hasyr|24;Al-Mumtahanah|13;As-Saff|14;Al-Jumu'ah|11;Al-Munafiqun|11;At-Tagabun|18;At-Talaq|12;At-Tahrim|12;Al-Mulk|30;Al-Qalam|52;Al-Haqqah|52;Al-Ma'arij|44;Nuh|28;Al-Jinn|28;Al-Muzzammil|20;Al-Muddassir|56;Al-Qiyamah|40;Al-Insan|31;Al-Mursalat|50;An-Naba'|40;An-Nazi'at|46;'Abasa|42;At-Takwir|29;Al-Infitar|19;Al-Mutaffifin|36;Al-Insyiqaq|25;Al-Buruj|22;At-Tariq|17;Al-A'la|19;Al-Gasyiyah|26;Al-Fajr|30;Al-Balad|20;Asy-Syams|15;Al-Lail|21;Ad-Duha|11;Asy-Syarh|8;At-Tin|8;Al-'Alaq|19;Al-Qadr|5;Al-Bayyinah|8;Az-Zalzalah|8;Al-'Adiyat|11;Al-Qari'ah|11;At-Takasur|8;Al-'Asr|3;Al-Humazah|9;Al-Fil|5;Quraisy|4;Al-Ma'un|7;Al-Kausar|3;Al-Kafirun|6;An-Nasr|3;Al-Lahab|5;Al-Ikhlas|4;Al-Falaq|5;An-Nas|6`

export const SURAHS: Surah[] = SURAH_RAW.split(';').map((entry, i) => {
  const [name, ayat] = entry.split('|')
  return { number: i + 1, name, ayat: Number(ayat) }
})

export const JILID_OPTIONS = ['Iqro 1', 'Iqro 2', 'Iqro 3', 'Iqro 4', 'Iqro 5', 'Iqro 6']
export const JILID_MAX_PAGE = 60
export const MUSHAF_PAGES = 604

export interface MaterialValue {
  type: MaterialType
  surahNumber: number
  ayatFrom: string
  ayatTo: string
  jilid: string
  jilidPage: string
  mushafFrom: string
  mushafTo: string
}

export const DEFAULT_MATERIAL: MaterialValue = {
  type: 'surah',
  surahNumber: 78, // An-Naba' — awal Juz 30, umum untuk murid hafalan
  ayatFrom: '',
  ayatTo: '',
  jilid: JILID_OPTIONS[0],
  jilidPage: '',
  mushafFrom: '',
  mushafTo: '',
}

export type MaterialResult =
  /** `ditukar`: pemberitahuan bila rentang diketik terbalik lalu diurutkan otomatis. */
  | { ok: true; type: MaterialType; detail: string; ditukar?: string }
  | { ok: false; error: string }

function parseInt0(raw: string): number | null {
  const t = raw.trim()
  return /^\d+$/.test(t) ? Number(t) : null
}

/** Ubah isian materi menjadi teks `material_detail`, atau kembalikan pesan error. */
export function resolveMaterial(v: MaterialValue): MaterialResult {
  if (v.type === 'surah') {
    const surah = SURAHS.find((s) => s.number === v.surahNumber)
    if (!surah) return { ok: false, error: 'Pilih surah terlebih dahulu.' }
    const from = parseInt0(v.ayatFrom)
    const to = v.ayatTo.trim() === '' ? from : parseInt0(v.ayatTo)
    if (from === null) return { ok: false, error: 'Isi ayat awal.' }
    if (to === null) return { ok: false, error: 'Ayat akhir harus berupa angka.' }
    // Urutan terbalik (mis. ayat 3 ke 2) dibaca sebagai rentang yang sama: ayat 2–3.
    const [awal, akhir] = from <= to ? [from, to] : [to, from]
    if (awal < 1 || akhir > surah.ayat)
      return { ok: false, error: `Surah ${surah.name} hanya ${surah.ayat} ayat.` }
    const range = awal === akhir ? `ayat ${awal}` : `ayat ${awal}–${akhir}`
    const ditukar = from > to ? `Ayat ${from} ke ${to} terbalik, jadi diurutkan menjadi ayat ${awal}–${akhir}.` : undefined
    return { ok: true, type: 'surah', detail: `${surah.name} ${range}`, ditukar }
  }

  if (v.type === 'jilid') {
    if (!JILID_OPTIONS.includes(v.jilid)) return { ok: false, error: 'Pilih jilid.' }
    const page = parseInt0(v.jilidPage)
    if (page === null) return { ok: false, error: 'Isi halaman jilid.' }
    if (page < 1 || page > JILID_MAX_PAGE)
      return { ok: false, error: `Halaman jilid harus 1–${JILID_MAX_PAGE}.` }
    return { ok: true, type: 'jilid', detail: `${v.jilid} hal. ${page}` }
  }

  const from = parseInt0(v.mushafFrom)
  const to = v.mushafTo.trim() === '' ? from : parseInt0(v.mushafTo)
  if (from === null) return { ok: false, error: 'Isi halaman mushaf.' }
  if (to === null) return { ok: false, error: 'Halaman akhir harus berupa angka.' }
  // Urutan terbalik dibaca sebagai rentang yang sama, seperti ayat.
  const [awal, akhir] = from <= to ? [from, to] : [to, from]
  if (awal < 1 || akhir > MUSHAF_PAGES)
    return { ok: false, error: `Halaman mushaf harus 1–${MUSHAF_PAGES}.` }
  const ditukar = from > to ? `Halaman ${from} ke ${to} terbalik, jadi diurutkan menjadi hal. ${awal}–${akhir}.` : undefined
  return { ok: true, type: 'halaman', detail: awal === akhir ? `Hal. ${awal}` : `Hal. ${awal}–${akhir}`, ditukar }
}

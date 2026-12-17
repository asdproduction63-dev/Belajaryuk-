// Pengiriman pesan WhatsApp lewat Fonnte (dipakai plugin phoneNumber Better Auth di #/server/auth).
//
// Mode dipilih otomatis dari environment, dibaca saat setiap pengiriman:
// - FONNTE_TOKEN terisi → kirim pesan sungguhan lewat https://api.fonnte.com/send dari nomor WA
//   yang ditautkan di dasbor Fonnte.
// - FONNTE_TOKEN kosong → MODE UJI (hanya di luar produksi): kode ditulis ke log server saja.
//
// Fungsi ini tidak pernah melempar error ke pemanggil: kegagalan hanya dicatat di log, supaya
// permintaan kode pemulihan selalu mendapat jawaban yang sama (tidak membocorkan nomor terdaftar).

import { tampilIdAnggota } from '#/lib/id-anggota'

const FONNTE_URL = 'https://api.fonnte.com/send'

/** Sensor nomor untuk log, mis. 6281234567890 → 62812****890. */
const samarkan = (nomor: string) => (nomor.length > 7 ? `${nomor.slice(0, 5)}****${nomor.slice(-3)}` : '****')

async function kirimWhatsApp(nomor: string, pesan: string, keteranganUji: string): Promise<void> {
  const token = process.env.FONNTE_TOKEN?.trim()
  if (!token) {
    // Di produksi, mode uji dimatikan: kode OTP di log = akses mengambil alih akun. Catat kesalahannya saja.
    if (process.env.NODE_ENV === 'production') {
      console.error(`[whatsapp] FONNTE_TOKEN kosong di produksi — pesan ke ${samarkan(nomor)} TIDAK dikirim. Isi FONNTE_TOKEN di environment.`)
      return
    }
    console.warn(
      [
        '[whatsapp · MODE UJI] FONNTE_TOKEN belum diisi, jadi pesan WhatsApp TIDAK dikirim.',
        `  ${keteranganUji} untuk ${nomor}:`,
        pesan
          .split('\n')
          .map((b) => `  | ${b}`)
          .join('\n'),
        '  Isi FONNTE_TOKEN (dari dasbor Fonnte) lalu mulai ulang server agar pesan dikirim sungguhan.',
      ].join('\n'),
    )
    return
  }

  try {
    const body = new FormData()
    body.set('target', nomor)
    body.set('message', pesan)
    body.set('countryCode', '62')
    // Batas 10 detik supaya Fonnte yang lambat tidak membuat halaman ikut menggantung.
    const res = await fetch(FONNTE_URL, {
      method: 'POST',
      headers: { authorization: token },
      body,
      signal: AbortSignal.timeout(10_000),
    })
    const hasil = (await res.json().catch(() => null)) as { status?: boolean; reason?: string } | null
    if (!res.ok || !hasil?.status) {
      // Jangan cetak token atau kode; cukup status & alasan dari Fonnte.
      console.error(
        `[whatsapp] Fonnte menolak pengiriman ke ${samarkan(nomor)} (HTTP ${res.status}): ${hasil?.reason ?? 'tanpa keterangan'}`,
      )
    }
  } catch (err) {
    console.error('[whatsapp] Gagal menghubungi Fonnte:', err instanceof Error ? err.message : err)
  }
}

const barisId = (idAnggota: string | null) =>
  idAnggota ? [`ID anggota Anda: *${tampilIdAnggota(idAnggota)}*`, 'Simpan ID ini. Anda memakainya untuk masuk ke aplikasi.', ''] : []

/** Kode untuk memastikan nomor WA benar milik guru (saat mendaftar / di Pengaturan). */
export function kirimKodeVerifikasiWa(nomor: string, kode: string, berlakuMenit: number, idAnggota: string | null) {
  return kirimWhatsApp(
    nomor,
    [
      `Kode verifikasi Belajar Yuk!!: *${kode}*`,
      '',
      ...barisId(idAnggota),
      `Masukkan kode ini untuk menautkan nomor WhatsApp ke akun Anda. Berlaku ${berlakuMenit} menit.`,
      'Jangan berikan kode ini kepada siapa pun. Bila Anda tidak memintanya, abaikan pesan ini.',
    ].join('\n'),
    'Kode verifikasi nomor',
  )
}

/** Kode untuk mengatur ulang kata sandi lewat WA. */
export function kirimKodePemulihanWa(nomor: string, kode: string, berlakuMenit: number, idAnggota: string | null) {
  return kirimWhatsApp(
    nomor,
    [
      `Kode pemulihan kata sandi Belajar Yuk!!: *${kode}*`,
      '',
      ...barisId(idAnggota),
      `Masukkan kode ini di halaman "Lupa kata sandi" untuk membuat kata sandi baru. Berlaku ${berlakuMenit} menit.`,
      'Jangan berikan kode ini kepada siapa pun, termasuk yang mengaku petugas. Bila Anda tidak memintanya, abaikan pesan ini; kata sandi Anda tidak berubah.',
    ].join('\n'),
    'Kode pemulihan kata sandi',
  )
}

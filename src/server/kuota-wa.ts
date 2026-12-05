// Kuota anti-spam untuk kode WhatsApp (Fonnte). Tanpa kuota, siapa pun yang mendaftar akun gratis bisa
// membanjiri nomor sembarang dengan pesan, menghabiskan kuota Fonnte, dan membuat nomor pengirim
// diblokir WhatsApp.
//
// Dicek di hook Better Auth (#/server/auth) SEBELUM kode dibuat & dikirim:
// - per nomor tujuan: maks 3 permintaan per jam, dan jeda minimal 60 detik antarpermintaan;
// - per guru (verifikasi nomor): maks 5 permintaan per hari;
// - seluruh aplikasi: maks WA_KUOTA_HARIAN permintaan per hari (bawaan 300).
// Kuota berlaku sama untuk nomor terdaftar maupun tidak, jadi jawabannya tidak membocorkan nomor mana
// yang terdaftar.
import { sql } from 'drizzle-orm'
import { db } from '#/server/db'
import { waOtpLog } from '#/server/schema'

export const KUOTA_WA = {
  perNomorPerJam: 3,
  jedaDetik: 60,
  perGuruPerHari: 5,
  globalPerHari: () => {
    const n = Number(process.env.WA_KUOTA_HARIAN)
    return Number.isInteger(n) && n > 0 ? n : 300
  },
} as const

export type JenisWa = 'verifikasi' | 'pemulihan'

/** Pesan penolakan berbahasa Indonesia, atau null bila boleh dikirim (dan permintaan dicatat). */
export async function ambilKuotaWa(nomor: string, jenis: JenisWa, userId: string | null): Promise<string | null> {
  const [hitung] = await db
    .select({
      nomorSejam: sql<number>`count(*) FILTER (WHERE ${waOtpLog.phoneNumber} = ${nomor} AND ${waOtpLog.createdAt} > now() - interval '1 hour')::int`,
      detikSejakTerakhir: sql<number | null>`extract(epoch FROM now() - max(${waOtpLog.createdAt}) FILTER (WHERE ${waOtpLog.phoneNumber} = ${nomor}))::int`,
      guruHariIni: userId
        ? sql<number>`count(*) FILTER (WHERE ${waOtpLog.userId} = ${userId})::int`
        : sql<number>`0`,
      globalHariIni: sql<number>`count(*)::int`,
    })
    .from(waOtpLog)
    .where(sql`${waOtpLog.createdAt} > now() - interval '1 day'`)

  const detik = hitung.detikSejakTerakhir
  if (detik !== null && detik < KUOTA_WA.jedaDetik) {
    return `Tunggu ${KUOTA_WA.jedaDetik - detik} detik sebelum meminta kode baru.`
  }
  if (hitung.nomorSejam >= KUOTA_WA.perNomorPerJam) {
    return 'Kode untuk nomor ini sudah diminta 3 kali dalam satu jam. Coba lagi nanti.'
  }
  if (userId && hitung.guruHariIni >= KUOTA_WA.perGuruPerHari) {
    return 'Batas permintaan kode hari ini sudah tercapai. Coba lagi besok.'
  }
  if (hitung.globalHariIni >= KUOTA_WA.globalPerHari()) {
    console.error('[whatsapp] Kuota harian seluruh aplikasi tercapai; permintaan kode ditolak.')
    return 'Layanan kode WhatsApp sedang sibuk. Coba lagi nanti.'
  }

  await db.insert(waOtpLog).values({ phoneNumber: nomor, jenis, userId })
  // Bersihkan catatan lama sesekali (cukup simpan 2 hari terakhir).
  if (Math.random() < 0.02) await db.delete(waOtpLog).where(sql`${waOtpLog.createdAt} < now() - interval '2 days'`)
  return null
}

// Pengiriman email aplikasi (dipakai hook sendResetPassword Better Auth di #/server/auth).
//
// Mode dipilih otomatis dari environment, dibaca saat setiap pengiriman:
// - RESEND_API_KEY terisi → kirim email sungguhan lewat Resend (REST API, tanpa pustaka tambahan),
//   pengirim = EMAIL_FROM (mis. "Ngaji Progress <noreply@domainanda.id>").
// - RESEND_API_KEY kosong → MODE UJI (hanya di luar produksi): tautan ditulis ke log server saja.
//   Begitu kunci diisi (lalu server dimulai ulang), otomatis kembali memakai email sungguhan.
//
// Fungsi ini tidak pernah melempar error ke pemanggil: kegagalan hanya dicatat di log, supaya
// permintaan tautan pemulihan selalu mendapat jawaban yang sama (tidak membocorkan akun).

import { tampilIdAnggota } from '#/lib/id-anggota'

const RESEND_URL = 'https://api.resend.com/emails'

interface ResetEmail {
  to: string
  /** Nama tampilan penerima (username akun); tidak wajib. */
  name?: string | null
  /** ID anggota untuk masuk; ikut dikirim supaya yang lupa ID bisa melihatnya lagi. */
  memberId?: string | null
  url: string
  /** Masa berlaku tautan dalam menit, untuk teks email. */
  expiresInMinutes: number
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

function isiEmail({ name, memberId, url, expiresInMinutes }: ResetEmail) {
  const sapaan = name ? `Assalamu'alaikum, ${name}.` : "Assalamu'alaikum."
  const barisId = memberId ? `ID anggota Anda untuk masuk: ${tampilIdAnggota(memberId)}` : null
  const text = [
    sapaan,
    '',
    ...(barisId ? [barisId, ''] : []),
    'Kami menerima permintaan untuk mengatur ulang kata sandi akun Anda.',
    'Buka tautan berikut untuk membuat kata sandi baru:',
    url,
    '',
    `Tautan ini berlaku ${expiresInMinutes} menit dan hanya bisa dipakai sekali.`,
    'Bila Anda tidak meminta pengaturan ulang, abaikan email ini — kata sandi Anda tidak berubah.',
  ].join('\n')
  const html = `<div style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;font-size:15px;line-height:1.6;color:#1e293b;max-width:520px">
<p>${escapeHtml(sapaan)}</p>
${barisId ? `<p>${escapeHtml(barisId)}</p>\n` : ''}<p>Kami menerima permintaan untuk mengatur ulang kata sandi akun Anda.</p>
<p><a href="${escapeHtml(url)}" style="display:inline-block;background:#059669;color:#fff;text-decoration:none;font-weight:600;padding:10px 18px;border-radius:10px">Atur ulang kata sandi</a></p>
<p style="font-size:13px;color:#475569">Tautan ini berlaku ${expiresInMinutes} menit dan hanya bisa dipakai sekali. Bila tombol tidak bisa diklik, salin alamat ini ke peramban:<br><span style="word-break:break-all">${escapeHtml(url)}</span></p>
<p style="font-size:13px;color:#475569">Bila Anda tidak meminta pengaturan ulang, abaikan email ini — kata sandi Anda tidak berubah.</p>
</div>`
  return { subject: 'Atur ulang kata sandi akun Anda', text, html }
}

/** Kirim email tautan pemulihan kata sandi (Resend) atau tulis tautannya ke log server (mode uji). */
export async function sendPasswordResetEmail(email: ResetEmail): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim()
  if (!apiKey) {
    // Di produksi, mode uji dimatikan: log server bisa dibaca orang lain (tim, log drain), dan
    // tautan di log = akses mengambil alih akun. Catat kesalahannya saja, tanpa tautan.
    if (process.env.NODE_ENV === 'production') {
      console.error('[email] RESEND_API_KEY kosong di produksi — email pemulihan TIDAK dikirim. Isi RESEND_API_KEY di environment.')
      return
    }
    console.warn(
      [
        '[email · MODE UJI] RESEND_API_KEY belum diisi, jadi email TIDAK dikirim.',
        `  Tautan pemulihan kata sandi untuk ${email.to} (berlaku ${email.expiresInMinutes} menit):`,
        `  ${email.url}`,
        '  Mode ini hanya untuk masa uji. Isi RESEND_API_KEY dan EMAIL_FROM agar tautan dikirim lewat email.',
      ].join('\n'),
    )
    return
  }

  const from = process.env.EMAIL_FROM?.trim()
  if (!from) {
    console.error('[email] RESEND_API_KEY terisi tetapi EMAIL_FROM kosong — email pemulihan tidak dikirim.')
    return
  }

  try {
    const { subject, text, html } = isiEmail(email)
    const res = await fetch(RESEND_URL, {
      method: 'POST',
      headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from, to: [email.to], subject, text, html }),
    })
    if (!res.ok) {
      // Jangan cetak kunci atau tautan; cukup status & pesan dari Resend.
      const detail = (await res.text()).slice(0, 300)
      console.error(`[email] Resend menolak pengiriman email pemulihan (HTTP ${res.status}): ${detail}`)
    }
  } catch (err) {
    console.error('[email] Gagal menghubungi Resend:', err instanceof Error ? err.message : err)
  }
}

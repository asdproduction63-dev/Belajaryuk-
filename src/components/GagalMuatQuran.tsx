// Tampilan bila data dari equran.id gagal dimuat (jaringan putus / layanan bermasalah).
import { useRouter } from '@tanstack/react-router'
import { PageHeader, Notice } from '#/components/PageHeader'
import { QuranError } from '#/lib/quran'

export function GagalMuatQuran({ judul, error, reset }: { judul: string; error: unknown; reset: () => void }) {
  const router = useRouter()
  const pesan =
    error instanceof QuranError || (error instanceof Error && error.message.includes('equran'))
      ? error.message
      : "Al-Qur'an belum bisa dimuat. Periksa koneksi lalu coba lagi."
  return (
    <div className="min-h-screen bg-latar text-teks">
      <PageHeader title={judul} />
      <main className="mx-auto max-w-3xl space-y-4 px-4 py-4 md:py-6">
        <Notice tone="error">{pesan}</Notice>
        <button
          type="button"
          onClick={() => {
            reset()
            void router.invalidate()
          }}
          className="rounded-md bg-aksen px-4 py-2.5 text-sm font-semibold text-aksen-teks hover:bg-aksen-hover"
        >
          Coba lagi
        </button>
      </main>
    </div>
  )
}

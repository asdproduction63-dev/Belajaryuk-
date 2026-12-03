// Latar sidebar desktop: efek Vanta NET (titik & garis seperti rasi bintang, warna emas logo) di
// atas navy "punggung buku", ditambah ikon "By" Belajar Yuk!! samar di bagian bawah.
//
// Atas permintaan pemilik produk (gerak terus-menerus dipilih secara sadar), dengan batasan hemat:
// - Hanya dimuat di layar ≥ 768px (sidebar tidak ada di ponsel) dan dimuat belakangan (import
//   dinamis), jadi three.js tidak ikut memperlambat tampilan pertama.
// - Tidak berjalan bila perangkat memakai "kurangi gerak": latar tetap navy polos + ikon.
// - Dihentikan saat tab tidak terlihat, dinyalakan lagi saat kembali.
// - Kanvas transparan; warna latar tetap dari token --color-punggung (ikut tema terang/gelap).
// Murni hiasan: aria-hidden, tidak menangkap klik.
import { useEffect, useRef } from 'react'

type EfekVanta = { destroy: () => void; resize: () => void }

export function LatarSidebar() {
  const wadah = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = wadah.current
    if (!el) return
    const layarLebar = window.matchMedia('(min-width: 768px)')
    const kurangiGerak = window.matchMedia('(prefers-reduced-motion: reduce)')
    let efek: EfekVanta | null = null
    let batal = false
    let memuat = false

    async function nyalakan() {
      if (efek || memuat || batal || !el) return
      if (!layarLebar.matches || kurangiGerak.matches || document.hidden) return
      memuat = true
      try {
        const [THREE, modul] = await Promise.all([import('three'), import('vanta/dist/vanta.net.min')])
        // Berkas Vanta berformat UMD: fungsi efek bisa berada di default, default.default, atau
        // window.VANTA.NET, tergantung cara bundler membungkusnya.
        let NET: unknown = modul
        while (NET && typeof NET !== 'function' && typeof NET === 'object' && 'default' in NET) {
          NET = (NET as { default: unknown }).default
        }
        if (typeof NET !== 'function') NET = (window as { VANTA?: { NET?: unknown } }).VANTA?.NET
        if (typeof NET !== 'function') throw new Error('Fungsi efek NET tidak ditemukan.')
        if (batal || efek || document.hidden) return
        efek = (NET as (o: Record<string, unknown>) => EfekVanta)({
          el,
          THREE,
          mouseControls: true,
          touchControls: false,
          gyroControls: false,
          minHeight: 200,
          minWidth: 60,
          scale: 1,
          color: 0xb07e1c, // emas logo
          backgroundAlpha: 0, // latar navy dari CSS
          points: 7,
          maxDistance: 17,
          spacing: 19,
          showDots: true,
        })
      } catch (e) {
        // Gagal memuat (mis. WebGL tidak tersedia): biarkan latar navy polos.
        console.warn('[LatarSidebar] efek Vanta tidak bisa dimuat', e)
      } finally {
        memuat = false
      }
    }

    function matikan() {
      efek?.destroy()
      efek = null
    }

    const periksa = () => {
      if (!layarLebar.matches || kurangiGerak.matches || document.hidden) matikan()
      else void nyalakan()
    }

    // Lebar sidebar berubah saat diciutkan/dilebarkan → kanvas ikut menyesuaikan.
    const pengamat = new ResizeObserver(() => efek?.resize())
    pengamat.observe(el)

    document.addEventListener('visibilitychange', periksa)
    layarLebar.addEventListener('change', periksa)
    kurangiGerak.addEventListener('change', periksa)
    periksa()

    return () => {
      batal = true
      pengamat.disconnect()
      document.removeEventListener('visibilitychange', periksa)
      layarLebar.removeEventListener('change', periksa)
      kurangiGerak.removeEventListener('change', periksa)
      matikan()
    }
  }, [])

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div ref={wadah} className="absolute inset-0" />
      <img
        src="/brand/ikon-512.png"
        width={512}
        height={512}
        alt=""
        loading="lazy"
        decoding="async"
        className="hanya-lebar absolute -bottom-8 -right-10 w-48 rotate-[-8deg] opacity-[0.12]"
      />
    </div>
  )
}

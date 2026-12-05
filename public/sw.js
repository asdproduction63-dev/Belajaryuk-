// Service worker Belajar Yuk!! — membuat aplikasi bisa dipasang (PWA) dan cepat dibuka ulang.
//
// Yang disimpan di perangkat HANYA berkas statis tanpa data pribadi:
//   - /assets/* (JS & CSS hasil build; nama berkasnya memuat hash, jadi isinya tidak pernah berubah)
//   - /brand/*  (logo & ikon)
//   - /offline.html (halaman "tidak ada koneksi")
// Halaman HTML, /api/*, dan pemanggilan server function TIDAK pernah disimpan, karena isinya data
// murid milik guru yang sedang masuk. Semua itu selalu diambil langsung dari server.
//
// Ganti VERSI bila daftar PRECACHE atau logika di bawah berubah; cache versi lama dihapus otomatis.
const VERSI = 'v1'
const CACHE = `belajar-yuk-${VERSI}`
const OFFLINE = '/offline.html'
const PRECACHE = [OFFLINE, '/brand/ikon-192.png', '/manifest.webmanifest']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('belajar-yuk-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  // Audio murottal (equran.id) dan sumber luar lain dibiarkan ke browser.
  if (url.origin !== self.location.origin) return

  // Pindah halaman: selalu dari jaringan; bila gagal (offline), tampilkan halaman offline.
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).catch(() => caches.match(OFFLINE).then((r) => r || Response.error())))
    return
  }

  // Berkas build ber-hash: ambil dari cache dulu, unduh sekali bila belum ada.
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(dariCacheDulu(req))
    return
  }

  // Logo & ikon: tampilkan versi cache, sambil memperbarui di belakang layar.
  if (url.pathname.startsWith('/brand/')) {
    event.respondWith(cacheSambilPerbarui(req, event))
  }
  // Selain itu (API, server function, data) tidak disentuh: langsung ke jaringan.
})

async function dariCacheDulu(req) {
  const cache = await caches.open(CACHE)
  const ada = await cache.match(req)
  if (ada) return ada
  const res = await fetch(req)
  if (res.ok) cache.put(req, res.clone())
  return res
}

async function cacheSambilPerbarui(req, event) {
  const cache = await caches.open(CACHE)
  const ada = await cache.match(req)
  const baru = fetch(req)
    .then((res) => {
      if (res.ok) cache.put(req, res.clone())
      return res
    })
    .catch(() => null)
  if (ada) {
    event.waitUntil(baru)
    return ada
  }
  return (await baru) || Response.error()
}

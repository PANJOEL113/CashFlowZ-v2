# Audit Animasi & Kelancaran — CashFlowZ

Dokumen ini berisi hasil audit menyeluruh terhadap seluruh halaman, modal, komponen, interaksi, dan penyebab *jank* / ketidaklancaran pada web **CashFlowZ** (Desktop & Mobile), beserta standar token animasi dan rencana pengerjaan bertahap.

---

## 1. Standar Desain Animasi (Target Konsistensi)

| Token / Aturan | Nilai Target | Keterangan |
| :--- | :--- | :--- |
| **Masuk (Enter)** | `250ms` (`--cf-dur-in`) | Modal, drawer, bottom sheet, toast, dropdown, tab crossfade |
| **Keluar (Exit)** | `150ms` (`--cf-dur-out`) | Tutup modal/sheet/toast/dropdown lebih cepat agar terasa responsif |
| **Tekan Tombol (Press)** | `100ms` (`--cf-dur-press`) | `transform: scale(0.97)` / `translateY(1px)` saat `:active` |
| **Easing Utama** | `cubic-bezier(0.22, 1, 0.36, 1)` | Decelerate halus untuk elemen masuk & perpindahan UI |
| **Properti GPU-only** | `transform`, `opacity` | Hindari animasi `width`, `height`, `max-height`, `top`, `left`, `padding` |
| **Aksesibilitas** | `@media (prefers-reduced-motion: reduce)` | Matikan/ringkas gerak di semua stylesheet termasuk animasi JS/SVG baru |
| **Pertahankan** | Maskot babi `cf-catat-dock` & `cf-catat-sticker` | Tidak diubah; tetap berjalan penuh (termasuk fallback reduced-motion) |

---

## 2. Temuan Penyebab Tidak Smooth (Audit Performa)

1. **Animasi properti layout (`width`, `height`, `max-height`, `left`, `max-width`, `padding`)** yang memicu *reflow/relayout*:
   - `css/components.css` (`max-height` & `padding` pada accordion/collapse, `width` & `left` pada toggle/tab indicator).
   - `css/mobile-redesign.css` (`transition: height 300ms` pada `.cfm-wallet-stack`).
   - `css/desktop-redesign.css` (`transition: height 240ms`, `transition: max-width 240ms`).
   - `css/dashboard-doodle.css` (`transition: width 900ms ease`).
2. **Pemakaian `transition: all`** di banyak komponen (`css/components.css`, `css/layout.css`, `css/desktop-redesign.css`, `css/responsive.css`), memaksa browser memantau seluruh properti CSS alih-alih hanya `transform` dan `opacity`.
3. **`backdrop-filter: blur(...)` pada overlay & komponen mobile** (`css/components.css`, `css/mobile-redesign.css`, `css/layout.css`, `css/views.css`), berat di HP kelas bawah saat bersamaan dengan animasi slide/fade.
4. **Render ulang seluruh daftar (`innerHTML = ...`)** setiap kali mengetik pencarian, mengubah filter, atau sortir di `js/views/transaction.js` dan `js/views/insight-detail.js` tanpa *debounce* input maupun transisi baris.
5. **Gambar tanpa ukuran/rasio tetap** (preview/thumbnail `strukUrl` di form & detail transaksi serta avatar profil) yang berpotensi memicu lompatan layout (*CLS*) saat gambar selesai dimuat dari jaringan.
6. **Lompatan scroll mendadak** (`window.scrollTo(0, 0)`) saat berpindah halaman di mobile (`js/router.js`) sebelum transisi selesai.
7. **Catatan positif:** Tidak ditemukan kebocoran `scroll`/`resize` listener di `js/`, dan `Modal.swap()` serta transisi arah halaman mobile (`data-nav-dir`) sudah menggunakan `transform` + `opacity`.

---

## 3. Tabel Audit Lengkap per Halaman & Komponen

| No | Halaman / Komponen | Kondisi Sekarang | Animasi yang Disarankan | File Terkait | Prioritas | Risiko |
| :-: | :--- | :--- | :--- | :--- | :---: | :--- |
| 1 | **Token & Reduced Motion Global** | Durasi campur (`140ms`, `150ms`, `240ms`, `260ms`, `300ms`, `900ms`); banyak `transition: all`. | Satukan token `--cf-dur-in: 250ms`, `--cf-dur-out: 150ms`, `--cf-dur-press: 100ms`, easing standar; ganti `transition: all` ke properti spesifik (`transform`, `opacity`, `background-color`, `border-color`). | `css/base.css`, `css/components.css`, `css/desktop-redesign.css`, `css/mobile-redesign.css` | **Tinggi** | Rendah (perubahan CSS terpusat) |
| 2 | **Splash & Loading Screen** | Progress bar pakai `width` & `left`; keluar overlay langsung `hidden = true` tanpa fade-out. | Ganti progress bar ke `transform: scaleX(...)` (`transform-origin: left`); tambah fade-out `150ms` saat splash selesai. | `js/components/loading-screen.js`, `js/auth.js`, `css/components.css` | **Sedang** | Rendah |
| 3 | **Login / Register / Reset Password** | Muncul statis; pesan error muncul tiba-tiba tanpa umpan balik input; tombol submit tidak ada efek tekan seragam. | Tambahkan `shake` halus (`240ms`, `translateX`) pada box/input saat validasi/login gagal; press `100ms` pada tombol; fade+slide masuk kartu login `250ms`. | `js/auth.js`, `css/components.css`, `css/views.css` | **Rendah** | Rendah |
| 4 | **Transisi Antar Halaman (Desktop)** | Mobile sudah punya `data-nav-dir` (`forward`/`back`/`fade`), tetapi Desktop belum ada transisi masuk/keluar yang konsisten. | Tambahkan crossfade + micro-slide vertikal (`translate3d(0, 8px, 0)`, masuk `250ms`, keluar `150ms`) pada `#viewRoot` di Desktop; tunda `window.scrollTo` mobile setelah exit selesai. | `js/router.js`, `css/desktop-redesign.css`, `css/mobile-redesign.css` | **Tinggi** | Sedang (sinkronisasi timer `_exitTimer`) |
| 5 | **Navigasi Sidebar (PC) & Bottom Nav (HP)** | Hover/active sidebar hanya ganti warna; bottom nav aktif berubah instan tanpa indikator meluncur; tombol `+` & maskot babi sudah bagus. | Pertahankan maskot babi `cf-catat-dock`; tambah press `100ms` (`scale(0.96)`) pada item bottom nav & `translateX(2px)` hover halus pada item sidebar PC; indikator pil aktif meluncur (opsional ringan via `transform`). | `js/layout.js`, `css/desktop-redesign.css`, `css/mobile-redesign.css` | **Sedang** | Rendah |
| 6 | **Quick Pick Sheet ("Mau catat apa?")** | Muncul/tutup masih relatif kaku dibanding modal utama; kartu pilihan hanya ubah border/warna hover. | Terapkan bottom-sheet slide-up `250ms` di HP / scale-fade `250ms` di PC dengan keluar `150ms`; stagger ringan (`30ms` per kartu) & press `100ms`. | `js/layout.js`, `css/desktop-redesign.css`, `css/mobile-redesign.css` | **Sedang** | Rendah |
| 7 | **Modal Global & Swap (AI ↔ Manual)** | `Modal.open`, `Modal.close`, `Modal.swap` sudah ada (`170ms`/`150ms`), namun overlay pakai `backdrop-filter: blur(8px)` yang berat di HP murah. | Selaraskan durasi masuk `250ms` & keluar `150ms`; matikan/kurangi `backdrop-filter` pada `@media (max-width: 900px)` pakai scrim solid semi-transparan agar FPS tetap 60 di HP kelas bawah. | `js/components/modal.js`, `css/components.css`, `css/mobile-redesign.css` | **Tinggi** | Rendah |
| 8 | **Toast Notifikasi** | Sudah ada `toastIn`/`toastOut`, tapi durasi `240ms` untuk keluar dan memakai `backdrop-filter: blur(14px)`. | Ubah keluar toast jadi `150ms` (`translate3d(24px,0,0)` / `translate3d(0,-12px,0)` di HP); kurangi/hapus `backdrop-filter` di mobile. | `js/components/toast.js`, `css/components.css` | **Sedang** | Rendah |
| 9 | **Dashboard: 4 Kartu Ringkasan** | Angka & kartu muncul langsung setelah data datang (kadang terlihat loncat dari `Rp 0` ke nilai asli). | Skeleton shimmer ringan saat fetch awal; rolling/count-up angka cepat (`250ms`, non-blocking) atau fade-in nilai; hover `translateY(-2px)` di PC. | `js/views/dashboard.js`, `css/desktop-redesign.css`, `css/mobile-redesign.css` | **Sedang** | Sedang (jangan tunda interaksi) |
| 10 | **Dashboard: Kantong Dompet (Mobile Accordion)** | `.cfm-wallet-stack` menganimasikan `height: 300ms` (memicu relayout tiap frame). | Ubah animasi buka/tutup dompet memakai `grid-template-rows: 0fr -> 1fr` atau `transform` + `opacity` stagger `250ms` untuk tiap chip/baris dompet, ikon chevron rotate `200ms`. | `js/views/dashboard.js`, `css/mobile-redesign.css` | **Tinggi** | Sedang (perlu cek tinggi kartu) |
| 11 | **Dashboard: Grafik Arus Kas Harian** | Chart.js render standar; ganti rentang (`Bulan Ini`/`6B`/`12B`) merender ulang canvas seketika. | Aktifkan durasi animasi Chart.js yang singkat (`250ms`, `easeOutQuart`) saat ganti rentang, dan nonaktifkan animasi berat pada layar sempit/reduced-motion. | `js/charts.js`, `js/views/dashboard.js` | **Rendah** | Rendah |
| 12 | **Dashboard: Wishlist Tabungan** | Progress bar pakai `width` atau tanpa transisi masuk. | Animasikan fill bar dengan `transform: scaleX(...)` (`250ms`, `transform-origin: left`); press `100ms` pada tombol `Atur` / `Kelola target`. | `js/views/dashboard.js`, `css/desktop-redesign.css`, `css/mobile-redesign.css` | **Sedang** | Rendah |
| 13 | **Dashboard: Transaksi Terbaru (PC)** | Baris dirender ulang penuh saat `requestAnimationFrame` menyesuaikan jumlah item; hover sudah ada. | Render awal tidak berkedip: sembunyikan/fade-in baris tambahan (`opacity` `200ms`) dan hover halus dengan `transform: translateX(2px)`. | `js/views/dashboard.js`, `css/desktop-redesign.css` | **Sedang** | Rendah |
| 14 | **Dashboard: Kartu Struk AI (`#ai-dashboard-card`)** | Teks quote berubah mendadak dari `"AI sedang merangkum..."` ke hasil AI; bar Juara Boros statis. | Crossfade `200ms` saat status loading AI berganti ke hasil; mini bar Juara Boros pakai `transform: scaleX(...)` `250ms`; press `100ms` pada link `Lihat struk lengkap`. | `js/utils.js`, `js/views/dashboard.js`, `css/components.css` | **Sedang** | Rendah |
| 15 | **Halaman Transaksi: Filter, Search & Sort** | Ketik search atau ubah filter memanggil `renderList()` langsung per keystroke (render ulang seluruh tabel/list). | Tambah *debounce* `150ms` pada input search; gunakan crossfade/stagger ringan (`opacity` + `translateY(6px)`, maks 10 item pertama) agar pergantian daftar terasa halus; press `100ms` pada pil filter. | `js/views/transaction.js`, `css/desktop-redesign.css`, `css/mobile-redesign.css` | **Tinggi** | Sedang (pastikan listener row tetap aman) |
| 16 | **Halaman Transaksi: Detail Transaksi & Foto Struk** | Panel kanan PC (`#cftDetailPanel`) berganti isi instan saat klik baris; thumbnail foto struk tanpa rasio tetap sebelum load; lightbox muncul cepat. | Crossfade `180ms` saat ganti transaksi terpilih di panel detail PC; kunci `aspect-ratio` / tinggi kontainer thumbnail foto agar tidak loncat (*CLS*); zoom lightbox pakai scale+fade (`250ms` masuk, `150ms` keluar). | `js/views/transaction.js`, `css/components.css`, `css/desktop-redesign.css` | **Tinggi** | Rendah |
| 17 | **Form Tambah/Edit Transaksi Manual & `CFSelect`** | Segmen jenis (Pengeluaran/Pemasukan/Transfer) & dropdown custom (`CFSelect`) buka-tutup instan atau tanpa exit animation; error nominal pakai kelas `.error`. | Tambah `shake` (`240ms`) saat input nominal/wajib invalid; animasi dropdown `CFSelect` scaleY+opacity (`200ms` masuk, `150ms` keluar); press `100ms` pada tombol simpan & tombol kamera/galeri. | `js/modals/transaction.js`, `js/utils.js`, `css/components.css`, `css/mobile-redesign.css` | **Tinggi** | Sedang (jangan ganggu scroll dropdown) |
| 18 | **Modal Tambah dengan AI** | Tab `Teks Bebas` ↔ `Scan Struk` berganti instan via `innerHTML`; tombol dikte hanya ubah state; daftar hasil deteksi muncul langsung; simpan banyak item tanpa indikator sukses. | Crossfade konten tab (`200ms`); efek *pulse ring* ringan (opacity+scale, GPU) saat mikrofon aktif; animasi item hasil deteksi masuk (`stagger` ringan); toast/centang sukses saat simpan selesai. | `js/modals/ai-transaction.js`, `css/components.css` | **Sedang** | Sedang (jaga state input/file tidak reset) |
| 19 | **Evaluasi: Rapor & Donut Kategori** | Segmen donut SVG muncul penuh seketika; detail modal kategori muncul standar. | Animasi `stroke-dashoffset` ringan (`300ms`) pada segmen donut saat pertama kali render; hover/press `100ms` pada label callout interaktif. | `js/views/insight.js`, `css/desktop-redesign.css`, `css/mobile-redesign.css` | **Rendah** | Sedang (perhitungan keliling SVG harus presisi) |
| 20 | **Evaluasi: Tab Akun ↔ Merchant** | PC sudah pakai `.cfe-am-panel` slide+fade (`240ms`, bagus!); Mobile masih pakai toggle minimize instan pada Merchant kosong. | PC: pertahankan (hanya selaraskan durasi `250ms` dengan token global). Mobile: beri transisi fade+slide `200ms` saat kartu Merchant kosong dibuka/tutup. | `js/views/insight.js`, `css/desktop-redesign.css`, `css/mobile-redesign.css` | **Rendah** | Rendah |
| 21 | **Evaluasi: Kalender Heatmap & Bulan Ini vs Lalu** | Klik tanggal memfilter daftar instan; bar perbandingan pakai `height` inline tanpa transisi halus atau pakai `height`. | Crossfade `150ms` pada daftar harian `#cfeCalDayList` saat tanggal diklik; ubah bar perbandingan ke `transform: scaleY(...)` (`transform-origin: bottom`, `250ms`). | `js/views/insight.js`, `css/desktop-redesign.css`, `css/mobile-redesign.css` | **Sedang** | Rendah |
| 22 | **Evaluasi: Perkembangan Saldo & Kartu Struk AI (`#ai-statistik-card`)** | Grafik garis SVG statis; saat klik **Perbarui analisis**, teks langsung terganti saat respons tiba; tombol refresh punya `cf-spin`. | Pertahankan `cf-spin`; crossfade `200ms` saat hasil AI baru masuk; opsional animasi `stroke-dashoffset` tipis pada garis grafik saldo (`300ms`). | `js/views/insight.js`, `js/utils.js`, `css/components.css` | **Rendah** | Rendah |
| 23 | **Insight Detail (`#/insight-detail`)** | Filter & search merender ulang daftar penuh tanpa debounce; header grup tanggal buka-tutup instan. | Tambah *debounce* `150ms` pada search dan fade-in halus (`200ms`) untuk hasil daftar. | `js/views/insight-detail.js`, `css/desktop-redesign.css`, `css/mobile-redesign.css` | **Rendah** | Rendah |
| 24 | **Profil, Drawer Mobile & Pengaturan Tema** | Drawer profil mobile geser masuk/keluar; switch tema terang/gelap mengubah banyak warna sekaligus; crop avatar drag sudah responsif. | Selaraskan durasi drawer (`250ms` masuk, `150ms` keluar) & kurangi `backdrop-filter` di mobile; pastikan transisi tema hanya pada `background-color` & `color` kontainer utama; pertahankan logika drag crop avatar (`tidak perlu` animasi tambahan). | `js/views/profile.js`, `js/views/setting.js`, `js/layout.js`, `css/mobile-redesign.css` | **Sedang** | Rendah |
| 25 | **Empty State, Error State & Haptic Mobile** | Empty state muncul statis; feedback sentuh di HP belum seragam antar kartu/tombol. | Fade+scale halus (`250ms`, `scale(0.97) -> 1`) pada `.empty-state`; press `100ms` seragam pada semua tombol & baris yang bisa diklik; opsional `navigator.vibrate(8)` sangat ringan pada aksi sukses/hapus di HP yang mendukung. | `css/components.css`, `js/utils.js`, `css/mobile-redesign.css` | **Rendah** | Rendah |
| 26 | **Toolbar / Header Scroll & Infinite Scroll** | Halaman cukup ringkas dan memakai paginasi / scroll alami; tidak ada kebutuhan parallax atau scroll-spy berat. | **Tidak perlu** (menghindari listener scroll berat agar baterai & frame rate HP kelas bawah tetap terjaga). | — | — | Tidak ada |

---

## 4. Urutan Pengerjaan per Tahap

### Tahap 1 — Fondasi Token & Perbaikan Penyebab Tidak Smooth (Prioritas Tinggi)
1. Tetapkan satu set token durasi & easing global (`250ms` masuk, `150ms` keluar, `100ms` tekan tombol) di `css/base.css` serta pastikan `@media (prefers-reduced-motion: reduce)` mencakup seluruh komponen.
2. Hilangkan animasi properti layout (`width`, `height`, `max-height`, `left`, `padding`) dan `transition: all` di `css/components.css`, `css/mobile-redesign.css`, `css/desktop-redesign.css`, dan `css/dashboard-doodle.css`; ganti dengan `transform` & `opacity`.
3. Nonaktifkan/ringankan `backdrop-filter` pada layar mobile (`<= 900px`) untuk modal, toast, dan drawer agar animasi tetap 60 FPS di HP kelas bawah.
4. Kunci ukuran/rasio thumbnail foto struk (`aspect-ratio` / tinggi tetap) agar tidak terjadi loncatan layout (*CLS*).

### Tahap 2 — Transisi Navigasi, Modal, & Interaksi Utama (Prioritas Tinggi)
5. Tambahkan transisi masuk/keluar (`250ms`/`150ms`) pada `#viewRoot` untuk Desktop dan rapikan timing `window.scrollTo` mobile di `js/router.js`.
6. Selaraskan animasi `Modal`, `QuickPickSheet`, `Toast`, `CFSelect`, dan `shake` validasi error pada form Transaksi & Auth.
7. Terapkan micro-press `100ms` yang seragam pada tombol, pil filter, dan baris transaksi, sambil mempertahankan animasi maskot babi `cf-catat-dock` sepenuhnya.

### Tahap 3 — Daftar Transaksi, Accordion Dompet, & Kartu AI (Prioritas Tinggi/Sedang)
8. Tambahkan *debounce* `150ms` pada pencarian + crossfade daftar di `js/views/transaction.js` & `js/views/insight-detail.js`, serta crossfade panel detail PC saat berpindah transaksi.
9. Ubah accordion **Kantong Dompet** mobile (`.cfm-wallet-stack`) dari transisi `height` ke transisi berbasis `grid-template-rows` / `transform` + `opacity`.
10. Tambahkan skeleton ringan / crossfade hasil pada `#ai-dashboard-card`, `#ai-statistik-card`, dan progress bar **Wishlist Tabungan**.

### Tahap 4 — Poles Data Visual & Micro-Interaction Tambahan (Prioritas Sedang/Rendah)
11. Tambahkan animasi bar `scaleY` pada perbandingan **Bulan ini vs bulan lalu**, crossfade daftar harian kalender Evaluasi, serta animasi ringan pada Donut/Grafik Saldo & Empty State.
12. Uji menyeluruh di viewport Desktop & Mobile (termasuk mode `prefers-reduced-motion: reduce` dan simulasi CPU lambat) sebelum bump versi cache Service Worker.

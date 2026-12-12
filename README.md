<div align="center">
  <img src="asset/logo/wordmark-564.webp" alt="CashFlowZ" width="260" />
  <p><strong>Catat arus kas harian dengan tenang, rapi, dan sinkron di semua perangkat.</strong></p>

  [![PWA](https://img.shields.io/badge/PWA-Offline%20Ready-4E6E46?style=flat-square)](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps)
  [![Firebase](https://img.shields.io/badge/Sync-Firebase%20Realtime-E07A50?style=flat-square)](https://firebase.google.com/)
  [![Mobile First](https://img.shields.io/badge/Design-Editorial%20Warm%20Paper-B84A24?style=flat-square)](#tampilan--pengalaman)
  [![License: ISC](https://img.shields.io/badge/License-ISC-666158?style=flat-square)](package.json)
</div>

---

## Tentang CashFlowZ

**CashFlowZ** adalah aplikasi pencatatan keuangan pribadi berbasis web (**SPA & PWA**) yang dirancang agar terasa seperti buku catatan finansial modern—hangat, ringkas, dan nyaman dipakai setiap hari di ponsel maupun desktop.

Semua catatan tersinkronisasi secara *real-time* ke cloud dan tetap bisa digunakan saat koneksi terputus berkat dukungan mode *offline*.

---

## Fitur Utama

### 1. Beranda & Kantong Dompet
- **Ringkasan Sekilas:** Pantau total saldo, pemasukan, dan pengeluaran bulan berjalan dalam satu layar.
- **Kantong Dompet:** Saldo setiap dompet atau rekening terhitung otomatis dari saldo awal, pemasukan, pengeluaran, hingga transfer.
- **Target Tabungan:** Lacak progres dana darurat atau target tabungan langsung dari beranda.

### 2. Catatan Transaksi Lengkap
- **Pemasukan, Pengeluaran & Transfer:** Catat transaksi harian dengan cepat melalui tombol stiker celengan interaktif.
- **Detail Terstruktur:** Pilih dompet, kategori, subkategori (bisa tambah langsung), merchant, catatan, dan lampiran foto struk.
- **Pencarian & Filter Cepat:** Saring berdasarkan jenis transaksi, rentang waktu, kategori, atau urutkan sesuai kebutuhan.
- **Struk Detail:** Ketuk transaksi mana saja untuk melihat ringkasan struk yang rapi, mengedit, atau menghapus.

### 3. Insight & Evaluasi Keuangan
- **Porsi Pengeluaran & Pemasukan:** Grafik donat interaktif untuk melihat ke mana uang paling banyak mengalir.
- **Rincian per Akun & Merchant:** Lihat histori pengeluaran di tiap dompet maupun merchant langganan.
- **Kalender Aktivitas & Tren Saldo:** Peta intensitas belanja harian, perbandingan bulan ini vs bulan lalu, serta grafik perkembangan saldo.

### 4. Ekspor Laporan PDF, CSV & Backup
- **Pratinjau A4 Langsung:** Atur periode laporan (*Bulan Ini*, *3 Bulan*, *Semua*, atau *Rentang Kustom*) dan lihat pratinjau dokumen sebelum dicetak atau disimpan sebagai PDF.
- **Lampiran Format Debet & Kredit:** Tabel mutasi rapi dengan kolom **Debet (Masuk)** dan **Kredit (Keluar)** terpisah, lengkap dengan subkategori dan catatan.
- **Ekspor CSV & Backup JSON:** Unduh data ke format spreadsheet atau buat cadangan penuh untuk dipulihkan kapan saja.

### 5. Tampilan & Pengalaman
- **Editorial Warm Paper:** Palet warna kertas hangat dengan tipografi editorial yang nyaman di mata, tersedia dalam **Mode Terang** dan **Mode Gelap**.
- **Installable PWA & Offline Queue:** Dapat dipasang di layar utama HP (Android/iOS) dan tetap menerima pencatatan saat offline—data otomatis tersinkronisasi begitu internet kembali terhubung.

---

## Menjalankan Secara Lokal

Jalankan folder proyek menggunakan web server lokal (agar modul web dan PWA berjalan normal):

```bash
npx serve .
```

Atau dengan Python:

```bash
python -m http.server 8080
```

Kemudian buka alamat yang tampil di terminal melalui browser.

---

## Lisensi

Proyek ini dirilis di bawah lisensi **ISC**. Lihat berkas [package.json](package.json) untuk detailnya.

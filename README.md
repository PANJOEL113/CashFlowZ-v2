# CashFlowZ

[![License: ISC](https://img.shields.io/badge/License-ISC-yellow.svg)](https://opensource.org/licenses/ISC)
[![Firebase](https://img.shields.io/badge/Firebase-FFCA28?style=flat&logo=firebase&logoColor=black)](https://firebase.google.com/)
[![Chart.js](https://img.shields.io/badge/Chart.js-4.4.3-FF6384?style=flat)](https://www.chartjs.org/)
[![PWA](https://img.shields.io/badge/PWA-Offline%20Ready-29AC6B?style=flat)](#pwa--dukungan-offline)

Aplikasi pencatatan keuangan pribadi berbasis web (**SPA & PWA**) menggunakan HTML5, CSS3, Vanilla JavaScript, dan Firebase (Authentication & Firestore) dengan sinkronisasi *real-time* dan dukungan mode *offline*.

---

## ✨ Fitur Utama

### 🔐 Autentikasi & Sesi
- Login dan logout menggunakan email & password via **Firebase Authentication**.
- Opsi **Ingat Saya** (`localStorage`) atau sesi sementara (`sessionStorage`).
- Reset password melalui email dan deteksi status sesi secara *real-time*.

### 📊 Dashboard & Insight
- **Ringkasan Keuangan:** Saldo saat ini, total pemasukan & pengeluaran, serta perbandingan dengan periode sebelumnya.
- **Saldo per Dompet:** Dihitung otomatis dari saldo awal, pemasukan, pengeluaran, dan transfer antar akun.
- **Target Tabungan:** Progress bar pencapaian target langsung di dashboard.
- **6 Grafik Interaktif (Chart.js 4.4.3):** Tren pemasukan vs pengeluaran, pengeluaran per kategori, pemasukan per kategori, tren saldo kumulatif, perbandingan bulanan, dan pengeluaran per merchant — lengkap dengan *drill-down* per entitas.

### 💸 Transaksi & Manajemen Data
- **Tipe Transaksi:** Pemasukan, Pengeluaran, dan Transfer (termasuk transfer ke target tabungan).
- **Detail Lengkap:** Dompet/akun, kategori & subkategori (dengan *quick-add* inline), merchant, catatan, serta lampiran foto (kompresi otomatis & dukungan konversi HEIC/HEIF via `heic2any`).
- **Filter, Pencarian & Urutkan:** Filter tipe, rentang periode (hari/minggu/bulan/tahun/kustom), pencarian *real-time*, pengurutan, paginasi, serta *undo* saat menghapus transaksi.
- **CRUD Master Data:** Kelola dompet (+ upload logo), kategori & subkategori, merchant, dan target tabungan.

### 💾 Ekspor, Backup & Tema
- **Ekspor Data:** CSV (`rekap-keuangan.csv`), JSON Backup (`cashflow-backup-YYYY-MM-DD.json`), dan PDF (via *print layout* dengan ringkasan & grafik).
- **Import / Restore:** Pulihkan data dari file backup JSON (batch Firestore hingga 500 operasi per batch).
- **Dark Mode:** Toggle tema terang/gelap yang tersimpan ke Firestore.
- **Activity Log:** Mencatat riwayat perubahan data terbaru di Firestore.

### 📱 PWA & Dukungan Offline
- **Service Worker (`sw.js`):** Pre-cache aset statis dan modul aplikasi agar tetap bisa dibuka saat offline.
- **Offline Sync Queue:** Transaksi yang dibuat/diubah saat offline masuk ke antrean `localStorage` dan otomatis disinkronkan saat koneksi kembali.
- **Keyboard Shortcut:** `Ctrl/Cmd + S` (simpan form), `Ctrl/Cmd + F` (fokus pencarian), `Esc` (tutup modal).

---

## 📁 Struktur Proyek

```text
.
├── index.html                  # Entry point SPA (Splash, Login, App Shell)
├── 404.html                    # Halaman fallback
├── manifest.json               # Konfigurasi PWA
├── sw.js                       # Service Worker (caching & offline support)
├── package.json                # Dependency development (sharp)
├── gen-icons.js                # Script generator ikon PNG dari SVG
├── firebase.json               # Konfigurasi Firebase Hosting & Firestore
├── .firebaserc                 # Alias project Firebase
├── firestore.rules             # Security rules Firestore (isolasi per uid)
├── firestore.indexes.json      # Konfigurasi index Firestore
├── asset/
│   ├── logo/                   # Ikon PWA, favicon, dan splash screen
│   ├── LOGO FIKS/              # Aset SVG logo utama
│   └── wallets/                # Ikon dompet & e-wallet
├── css/
│   ├── base.css                # Design system (warna, tipografi, variabel tema)
│   ├── layout.css              # Sidebar, bottom navigation, dan tata letak utama
│   ├── views.css               # Styling tiap halaman
│   ├── components.css          # Komponen UI (kartu, tombol, modal, toast)
│   ├── dashboard-doodle.css    # Styling elemen visual dashboard
│   ├── doodle-unify.css        # Penyeragaman gaya visual doodle
│   └── responsive.css          # Breakpoint responsif
├── firebase/
│   ├── firebase-config.js      # Inisialisasi Firebase SDK v10.13.2
│   ├── auth.js                 # Wrapper Firebase Auth (window.FBAuth)
│   └── firestore.js            # Wrapper Firestore CRUD (window.FBStore)
└── js/
    ├── auth.js                 # Manajemen sesi & alur login
    ├── storage.js              # DataStore, cache in-memory, & sinkronisasi
    ├── utils.js                # Formatter, tema, SyncQueue, & helper lainnya
    ├── charts.js               # Konfigurasi dan tema Chart.js
    ├── layout.js               # Navigasi, header, & menu profil
    ├── router.js               # Hash-based router (#/dashboard, #/transaction, dll.)
    ├── components/             # Komponen reusable (modal, toast, filter)
    ├── modals/                 # Modal tambah/edit transaksi
    └── views/                  # View halaman (dashboard, transaction, insight, profile, setting)
```

---

## 🚀 Cara Menjalankan

### 1. Menjalankan Secara Lokal
Karena proyek ini menggunakan ES Modules (`type="module"`), jalankan melalui local web server (bukan langsung `file://`):

```bash
npx serve .
```
atau menggunakan Python:
```bash
python -m http.server 8080
```
Lalu buka `http://localhost:8080` (atau port yang tampil di terminal) di browser.

### 2. Prasyarat Akun
- Akun pengguna didaftarkan melalui **Firebase Console → Authentication** (provider Email/Password).
- Setelah login pertama kali, aplikasi mendukung mode offline menggunakan sesi yang tersimpan.

### 3. Perintah Development & Deploy
- **Generate ulang ikon PNG dari SVG** (memerlukan `npm install` untuk `sharp`):
  ```bash
  node gen-icons.js
  ```
- **Deploy ke Firebase Hosting:**
  ```bash
  firebase deploy
  ```

---

## ⚙️ Konfigurasi Firebase

- **Konfigurasi klien:** `firebase/firebase-config.js`
- **Hosting target:** `cflowz` (diatur di `firebase.json` dan `.firebaserc`)
- **Firestore location:** `asia-southeast2`
- **Security Rules:** `firestore.rules` membatasi akses baca/tulis hanya untuk masing-masing pengguna (`users/{uid}`).

---

## 🏗️ Arsitektur Singkat

```mermaid
flowchart TD
    HTML[index.html & CSS] --> Router[js/router.js]
    Router --> Views[Views & Modals]
    Views --> DataStore[js/storage.js]
    DataStore -->|Online| FBStore[firebase/firestore.js]
    DataStore -->|Offline| SyncQueue[SyncQueue localStorage]
    SyncQueue -->|Saat Online| FBStore
    Auth[js/auth.js] --> FBAuth[firebase/auth.js]
    SW[sw.js] --> Cache[Browser Cache API]
```

---

## 📄 Lisensi

Proyek ini menggunakan lisensi **ISC**. Lihat berkas [`package.json`](package.json).

# KINESTEP • LangkahCeria — Ringkasan & Penjelasan Website

**KINESTEP (LangkahCeria)** adalah aplikasi web terapi refleks dan koordinasi motorik anak yang terhubung secara *real-time* dengan perangkat keras karpet pijakan pintar (**ESP32 + Load Cell**).

---

## 1. Fitur Utama Website

1. **Autentikasi & Mode Demo**
   - **Login Google**: Orang tua/terapis dapat masuk menggunakan akun Google melalui Firebase Authentication.
   - **Mode Demo Cepat**: Tersedia akun demo (`Bunda Rani`) dengan akses terbatas khusus untuk mencoba **Mode Permainan (Mulai Latihan)** dan melihat **Hasil Latihan (Activity)**.

2. **Koneksi Alat Fisik (ESP32) Real-Time**
   - Terhubung melalui **EMQX Cloud (MQTT over WebSocket TLS `wss://`)** sehingga website yang sudah di-deploy (HTTPS) dapat berkomunikasi langsung dengan alat ESP32 tanpa perlu mengetik alamat IP lokal.
   - Status koneksi otomatis memantau detak data (*heartbeat*) dari alat; status **Terhubung** hanya aktif jika alat benar-benar sedang mengirim data.
   - Mendukung tombol **Tare** (menolkan sensor beban) dan pengaturan **Sensitivitas Pijakan (Threshold kg)**.

3. **Mode Latihan Interaktif**
   - **Visual & Suara**: Latihan santai dengan panduan visual dan instruksi suara bahasa Indonesia (`speechSynthesis`) yang tidak saling memotong.
   - **Tantangan Terukur**: Latihan dengan target jumlah langkah dan batas waktu per panel (3 detik/panel) untuk melatih kecepatan reaksi.
   - **Pilihan Arah**: Kiri, Atas, Bawah, Kanan, atau Acak.

4. **Pemantauan & Riwayat (Activity & Insight)**
   - Mencatat skor, akurasi pijakan, waktu reaksi rata-rata, dan riwayat sesi latihan anak.

---

## 2. Teknologi & Arsitektur

| Bagian | Teknologi |
| :--- | :--- |
| **Frontend** | React + Vite + Tailwind CSS |
| **Komunikasi Alat** | MQTT (`mqtt.js`) via EMQX Cloud (`wss://...:8084/mqtt`) |
| **Autentikasi & Database** | Firebase Authentication (Google) & Cloud Firestore |
| **Hosting** | Vercel (HTTPS) |

---

## 3. Struktur File Penting

- `src/App.jsx` — Halaman utama aplikasi, logika permainan, instruksi suara, navigasi tab, dan pembatasan mode demo.
- `src/hooks/useKinestepPad.js` — Hook penghubung MQTT ke EMQX Cloud untuk menerima data sensor (`kinestep/ks-pad-01/data`) dan mengirim perintah ke ESP32 (`kinestep/ks-pad-01/cmd`).
- `src/services/firebase.js` — Inisialisasi Firebase Auth, Google Provider, dan Cloud Firestore menggunakan environment variables (`VITE_FIREBASE_*`).
- `src/context/AuthProvider.jsx` — Manajemen sesi login, profil pengguna, dan data anak dari Firestore.
- `src/components/LoginScreen.jsx` — Halaman login (Email/Password, Google Sign-In, dan Demo Cepat).
- `public/favicon.svg` & `index.html` — Ikon tab browser dan judul website **KINESTEP • LangkahCeria**.

---

## 4. Panduan untuk Developer (Pengembangan Lanjutan)

### A. Menjalankan Proyek Secara Lokal
1. Install dependencies:
   ```bash
   npm install
   ```
2. Buat file `.env` di root proyek dengan kredensial Firebase:
   ```env
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=...
   VITE_FIREBASE_PROJECT_ID=...
   VITE_FIREBASE_STORAGE_BUCKET=...
   VITE_FIREBASE_MESSAGING_SENDER_ID=...
   VITE_FIREBASE_APP_ID=...
   ```
3. Jalankan server pengembangan:
   ```bash
   npm run dev
   ```
4. Build untuk produksi:
   ```bash
   npm run build
   ```

### B. Alur Data & Protokol Komunikasi
- **Autentikasi (`src/context/AuthProvider.jsx`)**:
  - Menyediakan `user`, `userChildren`, `activeChild`, `login`, `loginWithGoogle`, `register`, `logout`, dan `addChild` melalui hook `useAuth()`.
  - Akun demo (`rani.kusuma@email.com`) dibatasi hanya dapat mengakses tab **Mulai Latihan** dan **Activity**.
- **Koneksi Perangkat ESP32 (`src/hooks/useKinestepPad.js`)**:
  - Subscribe topik `kinestep/ks-pad-01/data` untuk menerima JSON sensor (`device_id`, `active_panel`, `pressure_kg`, `left_kg`, `right_kg`, `kiri_kg`, `atas_kg`, `bawah_kg`, `kanan_kg`).
  - Publish ke topik `kinestep/ks-pad-01/cmd` untuk mengirim perintah `TARE`, `SET_TARGET`, `BUZZER`, dan `SET_THRESHOLD`.
  - Status `isConnected` otomatis menjadi `false` jika tidak ada data masuk selama > 5 detik.

### C. Halaman & Tab di Aplikasi (`src/App.jsx`)
- **Beranda**: Ringkasan harian, status koneksi karpet ESP32, tombol Tare, dan grafik singkat.
- **Insight**: Grafik perkembangan waktu reaksi, akurasi, dan analisis motorik anak.
- **Mulai Latihan**: Modal pengaturan (sensitivitas kg, profil anak, target pad, mode latihan) dan arena permainan interaktif dengan panduan suara (`speechSynthesis`).
- **Activity**: Riwayat sesi latihan dan hasil evaluasi.
- **Profil**: Pengaturan akun orang tua/terapis dan daftar profil anak.

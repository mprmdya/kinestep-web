# Panduan Database Kinestep / LangkahCeria

Dokumen ini berisi dokumentasi skema database relasional untuk sistem akun pengguna, profil anak, dan data riwayat latihan motorik kinestep.

## Struktur Tabel

1. **`users`**
   - Menyimpan akun orang tua / terapis / admin.
   - Kolom: `id`, `name`, `email`, `password_hash`, `role`, `phone`, `avatar_color`, `created_at`, `updated_at`.

2. **`children`**
   - Menyimpan data profil anak yang dilatih oleh orang tua/terapis.
   - Kolom: `id`, `user_id` (FK), `name`, `birth_date`, `age_years`, `age_months`, `gender`, `weight_kg`, `device_id`, `notes`.

3. **`exercise_sessions`**
   - Menyimpan ringkasan setiap sesi latihan game pad ESP32.
   - Kolom: `id`, `child_id` (FK), `user_id` (FK), `game_mode`, `direction_mode`, `total_steps`, `correct_steps`, `score`, `avg_reaction_time_sec`, `avg_reaction_time_ms`, `motor_status`, `avg_pressure_kg`.

4. **`session_steps`**
   - Menyimpan rincian tiap pijakan langkah per sesi untuk analisis mendalam terapis.
   - Kolom: `id`, `session_id` (FK), `step_number`, `target_panel`, `actual_panel`, `is_correct`, `reaction_time_sec`, `score`, `pressure_kg`.

---

## Opsi Penerapan Database

### Opsi 1: Supabase / PostgreSQL (Sangat Direkomendasikan untuk Cloud)
1. Buka [Supabase](https://supabase.com) dan buat proyek baru.
2. Buka tab **SQL Editor**.
3. Salin isi berkas `database/schema.sql` dan jalankan query.
4. Anda dapat menggunakan Supabase Auth atau tabel `users` yang telah dibuat.

### Opsi 2: SQLite / PostgreSQL Lokal
Jika menggunakan Node.js/Express, Prisma, atau Drizzle ORM:
```bash
# Jalankan skema ke database PostgreSQL lokal
psql -U postgres -d kinestep -f database/schema.sql
```

### Opsi 3: Client-Side Database (Bawaan Aplikasi Web Saat Ini)
Aplikasi ini sudah dilengkapi dengan client-side repository (`src/services/db.js`) berbasis `localStorage` browser yang otomatis menginisialisasi skema dan akun demo, sehingga:
- Pengguna bisa langsung mendaftar akun baru (*Register*).
- Pengguna bisa langsung masuk (*Login*).
- Data sesi latihan dan anak tersimpan secara persisten di browser.

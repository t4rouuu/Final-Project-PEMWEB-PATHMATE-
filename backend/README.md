# PATHMATE — User Management API

Backend ini menangani register/login, profil mahasiswa, katalog skill, dan skill milik pengguna. Database memakai PostgreSQL dan Prisma.

## Menjalankan secara lokal

1. Pastikan PostgreSQL berjalan dan buat database bernama `pathmate`.
2. Dari folder `backend`, install dependency dan salin file konfigurasi:

   ```powershell
   npm install
   Copy-Item .env.example .env
   ```

3. Edit `.env` dengan koneksi PostgreSQL yang benar. Untuk PostgreSQL lokal, isi `DATABASE_URL` dan `DIRECT_URL` dengan URL database yang sama. Isi `JWT_SECRET` dengan secret acak minimal 32 karakter, misalnya:

   ```powershell
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```

4. Buat tabel dan isi katalog skill:

   ```powershell
   npm run db:migrate -- --name init
   npm run db:seed
   ```

5. Jalankan API:

   ```powershell
   npm run dev
   ```

API berjalan pada `http://localhost:3000`; cek `http://localhost:3000/api/health`.

## Menggunakan Neon

1. Buat project dan database di Neon, lalu salin connection string dari dashboard.
2. Isi `DATABASE_URL` dengan connection string **pooled** Neon (host biasanya memuat `-pooler`).
3. Isi `DIRECT_URL` dengan connection string **direct/non-pooled**. Prisma memakai `DIRECT_URL` untuk migrasi; aplikasi memakai `DATABASE_URL`.
4. Pertahankan parameter SSL dari connection string Neon, biasanya `sslmode=require`. Jangan kirim atau commit isi `.env`.
5. Jalankan migrasi, seed, dan server seperti langkah di atas.

## Endpoint

Semua endpoint berada di bawah `/api`. Endpoint profil dan skill memerlukan header `Authorization: Bearer <JWT>`.

| Method | Path | Keterangan |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Membuat akun baru; password disimpan dalam bentuk hash |
| `POST` | `/api/auth/login` | Login dan menerima JWT |
| `GET` | `/api/users/me` | Membaca profil dan skill pengguna |
| `PATCH` | `/api/users/me` | Memperbarui profil |
| `GET` | `/api/skills` | Mengambil katalog skill |
| `POST` | `/api/users/me/skills` | Menambahkan skill dan level ke profil |
| `DELETE` | `/api/users/me/skills/:skillId` | Menghapus skill dari profil |

`User`, `Skill`, dan `UserSkill` adalah bagian schema Anggota 1. Gabungkan model ini ke Prisma schema utama kelompok sebelum migrasi bersama dengan model Opportunity, Application, TeamMember, Goal, Task, dan ActivityLog.

Untuk sambungan frontend, atur `VITE_API_BASE_URL=http://localhost:3000/api` pada `frontend/.env`.

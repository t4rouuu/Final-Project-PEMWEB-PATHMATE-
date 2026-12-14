# PATHMATE API

Backend ini menangani register/login, profil mahasiswa, katalog skill, kesempatan, dan lamaran. Database memakai PostgreSQL dan Prisma.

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

Untuk database yang sudah memiliki riwayat migrasi dari anggota lain, jangan membuat ulang migrasi `init`. Setelah menyatukan schema dan folder migrasi tim, jalankan `npx prisma migrate deploy` dari folder `backend` untuk menerapkan migrasi yang belum dijalankan.

## Endpoint

Semua endpoint berada di bawah `/api`. Endpoint profil, skill, kesempatan, dan lamaran memerlukan header `Authorization: Bearer <JWT>`.

| Method | Path | Keterangan |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Membuat akun baru; password disimpan dalam bentuk hash |
| `POST` | `/api/auth/login` | Login dan menerima JWT |
| `GET` | `/api/users/me` | Membaca profil dan skill pengguna |
| `PATCH` | `/api/users/me` | Memperbarui profil |
| `GET` | `/api/skills` | Mengambil katalog skill |
| `POST` | `/api/users/me/skills` | Menambahkan skill dan level ke profil |
| `DELETE` | `/api/users/me/skills/:skillId` | Menghapus skill dari profil |
| `GET` | `/api/opportunities` | Discovery; mendukung `q`, `category`, `skill`, dan `mine=true` |
| `POST` | `/api/opportunities` | Membuat kesempatan |
| `GET` | `/api/opportunities/:id` | Detail kesempatan dan status lamaran pengguna |
| `PATCH` | `/api/opportunities/:id` | Mengubah kesempatan milik sendiri |
| `DELETE` | `/api/opportunities/:id` | Menghapus kesempatan milik sendiri |
| `GET` | `/api/opportunities/:id/applications` | Melihat lamaran masuk (pemilik saja) |
| `POST` | `/api/opportunities/:id/applications` | Mengirim lamaran |
| `GET` | `/api/applications/me` | Melihat lamaran pengguna saat ini |

## ERD

```mermaid
erDiagram
  USER {
    uuid id PK
    string fullName
    string email UK
    string passwordHash
    string nrp UK
    string department
    int semester
    string bio
    string portfolioUrl
    datetime createdAt
    datetime updatedAt
  }

  SKILL {
    uuid id PK
    string name UK
  }

  USER_SKILL {
    uuid userId PK, FK
    uuid skillId PK, FK
    enum level
    datetime createdAt
  }

  OPPORTUNITY {
    uuid id PK
    uuid ownerId FK
    string title
    string description
    string category
    string[] requiredSkills
    string location
    datetime deadline
    int maxMembers
    enum status
    datetime createdAt
    datetime updatedAt
  }

  APPLICATION {
    uuid id PK
    uuid opportunityId FK
    uuid applicantId FK
    string message
    enum status
    datetime createdAt
    datetime updatedAt
  }

  TEAM_MEMBER {
    uuid id PK
    uuid opportunityId FK
    uuid userId FK
    datetime joinedAt
  }

  ACTIVITY_LOG {
    uuid id PK
    uuid userId FK
    uuid opportunityId FK
    uuid applicationId FK
    enum action
    string description
    datetime createdAt
  }

  GOAL {
    uuid id PK
    uuid userId FK
    uuid opportunityId FK
    string title
    string description
    datetime deadline
    datetime createdAt
    datetime updatedAt
  }

  TASK {
    uuid id PK
    uuid goalId FK
    string title
    string description
    datetime deadline
    enum status
    datetime createdAt
    datetime updatedAt
  }

  USER ||--o{ USER_SKILL : has
  SKILL ||--o{ USER_SKILL : assigned_to
  USER ||--o{ OPPORTUNITY : owns
  OPPORTUNITY ||--o{ APPLICATION : receives
  USER ||--o{ APPLICATION : submits
  OPPORTUNITY ||--o{ TEAM_MEMBER : contains
  USER ||--o{ TEAM_MEMBER : joins
  USER ||--o{ ACTIVITY_LOG : performs
  OPPORTUNITY ||--o{ ACTIVITY_LOG : records
  APPLICATION o|--o{ ACTIVITY_LOG : referenced_by
  USER ||--o{ GOAL : creates
  OPPORTUNITY o|--o{ GOAL : related_to
  GOAL ||--o{ TASK : contains
```

`UK` menandakan nilai unik; `PK, FK` pada `USER_SKILL` membentuk primary key gabungan. Selain itu, pasangan `opportunityId`–`applicantId` pada `APPLICATION` dan `opportunityId`–`userId` pada `TEAM_MEMBER` juga unik. Relasi `GOAL.opportunityId` dan `ACTIVITY_LOG.applicationId` bersifat opsional.

Nilai `requiredSkills` disimpan sebagai array teks, bukan foreign key ke tabel `SKILL`. Kolom `APPLICATION.message` saat ini menyimpan teks nama atau tautan CV; aplikasi tidak mengunggah berkas CV.

`User`, `Skill`, dan `UserSkill` adalah bagian schema Anggota 1. Modul Opportunity menambahkan model `Opportunity` dan `Application` ke schema yang sama. Status lamaran dibaca di modul ini; perubahan status persetujuan dan pembuatan anggota tim perlu dikoordinasikan dengan Anggota 3. Gabungkan schema serta migrasi dengan anggota lain sebelum menerapkannya ke database Neon bersama.

Untuk sambungan frontend, atur `VITE_API_BASE_URL=http://localhost:3000/api` pada `frontend/.env`.

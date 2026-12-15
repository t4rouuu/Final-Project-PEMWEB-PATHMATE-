# PATHMATE — Student Growth & Opportunity Platform

**Find opportunities. Plan your growth. Build together.**

Proyek akhir Pemrograman Web (ET234305), Semester 3, Departemen Teknologi Informasi, Institut Teknologi Sepuluh Nopember (ITS).

## Anggota Kelompok dan Pembagian Tanggung Jawab

| Anggota | Nama / NRP | Tanggung jawab modul dan presentasi |
| --- | --- | --- |
| Anggota 1 | A. Algifari Rantiga Isdar — 5027251112 | Authentication, User Management, Profile & Skill Management, Dashboard Monitoring |
| Anggota 2 | Danish Faeyza Rusmawan — 5027251028 | Opportunity Management, Discovery, Search, Filter, Sorting & Pagination, Skill Picker & Skill Match, Application Submission |
| Anggota 3 | Marvelino Davas — 5027251085 | Application Processing, Business Rules & Database Transaction, Team Management, Activity Log, Goal & Task Management |

Setiap anggota bertanggung jawab atas analisis kebutuhan, rancangan database, ERD, serta pengujian yang berkaitan dengan modulnya. UI/UX, integrasi sistem, dokumentasi, dan persiapan demo dikoordinasikan bersama. Seluruh anggota tetap perlu memahami arsitektur sistem, seluruh ERD, dan alur integrasi frontend–backend–database.

## Tentang PATHMATE

PATHMATE adalah aplikasi web untuk membantu mahasiswa menemukan kesempatan pengembangan diri, mencari anggota tim, mengelola lamaran, dan merencanakan target belajar. Proses bisnis utama adalah **Opportunity Application & Team Formation**, mulai dari publikasi kesempatan hingga keputusan lamaran dan pembentukan tim.

## 1. Analisis masalah dan kebutuhan pengguna

Kesempatan seperti kompetisi, hackathon, dan proyek mahasiswa dapat tersebar di berbagai kanal komunikasi. Mahasiswa yang belum memiliki jaringan pertemanan luas dapat kesulitan menemukan kesempatan atau rekan dengan skill yang sesuai. Pemilik kesempatan juga membutuhkan cara untuk meninjau lamaran, memantau kuota, dan mengetahui siapa yang telah bergabung.

PATHMATE dirancang untuk mengatasi masalah tersebut melalui tiga aktivitas yang terhubung:

| Aktivitas | Kebutuhan pengguna | Solusi |
| --- | --- | --- |
| Discover | Menemukan kesempatan yang relevan | Pencarian, filter kategori dan skill, pengurutan, pagination, indikator Skill Match |
| Connect | Merekrut atau bergabung dengan tim | Publikasi kesempatan, pengiriman lamaran, review, keputusan, daftar anggota, riwayat aktivitas |
| Plan | Menyiapkan kemampuan dan target pribadi | Goal Planner, task, tenggat, progres penyelesaian, tautan opsional ke kesempatan |

Pengguna utama adalah mahasiswa. Akun yang sama dapat bertindak sebagai **owner** ketika membuat kesempatan dan sebagai **applicant** ketika melamar kesempatan milik mahasiswa lain. Owner dan applicant bukan dua jenis akun yang terpisah; hak akses ditentukan berdasarkan hubungan pengguna dengan data yang diakses.

Tujuan proyek adalah memudahkan discovery, membuat pembentukan tim lebih terstruktur, dan membantu mahasiswa memantau pengembangan diri. Analisis kebutuhan ini merupakan dasar rancangan aplikasi, bukan klaim bahwa efektivitasnya telah terbukti melalui survei atau pengujian pengguna berskala luas.

## 2. Fitur aplikasi

- **Authentication dan Profile:** register, login, profil, portfolio, dan skill beserta level kemampuan.
- **Opportunity Management:** membuat, melihat, mengubah, menghapus, mencari, memfilter, mengurutkan, dan menelusuri kesempatan secara terpaginasikan.
- **Skill Match:** membandingkan nama skill pada profil dengan persyaratan kesempatan; menampilkan persentase serta skill yang sudah atau belum dimiliki. Indikator bersifat informatif, bukan syarat melamar.
- **Application & Team Management:** pengiriman lamaran dengan referensi CV, review oleh owner, approve/reject, pembentukan tim otomatis saat approve, dan activity log.
- **Goal Planner:** CRUD goal dan task, status task, progres penyelesaian, serta tautan opsional ke opportunity.
- **Dashboard:** ringkasan kesempatan, lamaran, tim, goal, task, distribusi kategori/status lamaran, dan aktivitas terbaru; diperbarui otomatis setiap 30 detik ketika halaman dashboard aktif/mounted.

## 3. Arsitektur dan teknologi

```mermaid
flowchart LR
    U[Mahasiswa] --> F[React + Tailwind CSS]
    F -->|HTTP / JSON via Fetch API| B[Node.js + Express]
    B -->|Prisma ORM| D[(PostgreSQL / Neon)]
    D --> B
    B --> F
```

| Lapisan | Teknologi | Fungsi |
| --- | --- | --- |
| Frontend | React 18, React Router 7, Tailwind CSS 3, Vite 6 | Component, routing, form, state, tampilan dan komunikasi API |
| Backend | Node.js, Express 4 | REST API, validasi, aturan bisnis dan otorisasi |
| Database | PostgreSQL (lokal atau Neon), Prisma 6.12 | Model relasional, query, migrasi, transaksi |
| Authentication | JWT, bcryptjs | Autentikasi request dan hashing password |
| Version control | Git, GitHub | Kolaborasi dan riwayat perubahan |

Struktur direktori utama:

```text
frontend/
  src/
    components/      # Komponen UI yang digunakan kembali
    pages/           # Halaman aplikasi
    services/api.js  # Fetch API dan fungsi request per modul
    styles/index.css # Shared Tailwind styles
    App.jsx          # Routing dan state authentication
backend/
  prisma/
    schema.prisma    # Model dan relasi database
    migrations/      # Riwayat perubahan struktur database
    seed.js          # Data awal katalog skill
  src/
    routes/          # Endpoint dan aturan bisnis
    middleware/      # Autentikasi, penanganan error, async handler
    lib/prisma.js    # Prisma Client
    app.js           # Konfigurasi Express dan pemasangan router
    server.js        # Menjalankan HTTP server
```

## 4. Proses bisnis utama

```mermaid
flowchart TD
    A[Owner membuat opportunity] --> B[Applicant menemukan opportunity]
    B --> C[Applicant mengirim lamaran dan referensi CV]
    C --> P[PENDING]
    P -->|Owner mulai review| R[UNDER_REVIEW]
    R --> D{Keputusan owner}
    D -->|Approve jika kuota tersedia| Y[APPROVED]
    D -->|Reject| N[REJECTED]
    Y --> T[Application diperbarui + TeamMember dibuat + ActivityLog dicatat]
    N --> L[Application diperbarui + ActivityLog dicatat]
```

| Status lamaran | Tindakan yang diizinkan | Pelaku |
| --- | --- | --- |
| `PENDING` | Mulai review → `UNDER_REVIEW` | Owner |
| `UNDER_REVIEW` | Approve → `APPROVED`, atau reject → `REJECTED` | Owner |
| `APPROVED` | Lihat keputusan dan tim; tidak ada transisi lanjutan | Owner/applicant |
| `REJECTED` | Lihat keputusan; tidak ada transisi lanjutan | Owner/applicant |

Status kesempatan `OPEN` dan `CLOSED` berbeda dengan status lamaran. Kesempatan yang ditutup, melewati tenggat, atau penuh tidak menerima lamaran baru. Owner tetap dapat memproses lamaran yang telah masuk; approval tetap memerlukan kuota. Owner tidak menghabiskan slot rekrutmen. `maxMembers = null` berarti kuota tidak dibatasi. Membuka detail tidak otomatis mengubah status lamaran.

## 5. Database dan ERD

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

Model terdiri atas sembilan tabel yang digunakan oleh aplikasi. `PK` adalah primary key, `FK` foreign key, dan `UK` unique key. Definisi lengkap, tipe, indeks, dan nullability tersedia di [`schema.prisma`](backend/prisma/schema.prisma).

- **Induk–detail:** `Goal` → `Task`, serta `Opportunity` → `Application` (one-to-many).
- **Many-to-many:** `User` ↔ `Skill` melalui `UserSkill`; `User` ↔ `Opportunity` melalui `Application` (lamaran) dan `TeamMember` (keanggotaan).
- **Pencegahan duplikasi:** composite primary key `UserSkill(userId, skillId)` dan unique constraint `Application(opportunityId, applicantId)` serta `TeamMember(opportunityId, userId)`.
- **Relasi opsional:** `Goal.opportunityId` dan `ActivityLog.applicationId` dapat kosong. Penghapusan opportunity membuat tautan goal menjadi `null`; penghapusan application membuat referensi application pada log menjadi `null` apabila log masih ada. Penghapusan opportunity juga menghapus application, team member, dan activity log terkait melalui cascade. Penghapusan goal menghapus task miliknya.
- `Opportunity.requiredSkills` adalah array nama skill (`String[]`), bukan foreign key ke tabel `Skill`. Katalog backend digunakan sebagai pilihan pada UI, tanpa mengubah kontrak penyimpanan.
- `Application.message` menyimpan nama atau tautan CV. Aplikasi tidak menyediakan penyimpanan berkas CV.

### Migrasi dan seed

Riwayat migrasi di [`backend/prisma/migrations`](backend/prisma/migrations):

| Migrasi | Isi |
| --- | --- |
| `20261212083130_init` | User, Skill, UserSkill |
| `20261212161000_opportunities_applications` | Opportunity dan Application |
| `20261213181233_member3_foundation` | UNDER_REVIEW, TeamMember, ActivityLog, Goal, Task |

[`seed.js`](backend/prisma/seed.js) mengisi sembilan skill awal: React.js, Tailwind CSS, PostgreSQL, UI/UX Design, Node.js, Prisma ORM, Express.js, Figma, dan Python. Seed menggunakan `upsert` berdasarkan nama unik sehingga dapat dijalankan kembali tanpa menduplikasi nama yang sama.

## 6. Aturan bisnis dan transaksi

Aturan berikut diterapkan di backend, bukan hanya dengan menyembunyikan tombol di frontend.

| Aturan | Implementasi |
| --- | --- |
| Status hanya boleh mengikuti alur yang sah | `allowedTransitions` di `applications.js` |
| Kuota diperiksa dari data tersimpan | Hitung application `APPROVED` dalam transaksi; cegah pengurangan `maxMembers` di bawah jumlah approved |
| Tindakan ganda/bertentangan dicegah | Unique constraint, conditional update berdasarkan status sebelumnya, transaksi Serializable |
| Hanya owner boleh mengambil keputusan | Bandingkan `opportunity.ownerId` dengan `request.userId` dari JWT |
| Lamaran baru harus valid | Bukan owner sendiri; kesempatan OPEN, belum lewat tenggat, belum penuh; referensi CV wajib |
| Akses data pribadi | Goal dan task hanya dapat dikelola pemilik; detail tim hanya untuk owner/anggota, daftar pelamar untuk owner |

### Atomic approval

Endpoint `PATCH /api/applications/:applicationId/status` menjalankan `prisma.$transaction()` dengan isolation level `Serializable`.

```mermaid
flowchart TD
    S[Request APPROVED] --> V[Validasi owner, status, dan kuota]
    V --> A[Update Application]
    A --> T[Create TeamMember]
    T --> L[Create ActivityLog]
    L --> C[Commit jika semua berhasil]
    V -. gagal .-> R[Rollback / tidak ada perubahan tersimpan]
    A -. gagal .-> R
    T -. gagal .-> R
    L -. gagal .-> R
```

Ketiga operasi perubahan data berada dalam satu transaksi. Jika insert `TeamMember` gagal setelah status diperbarui, update status ikut dibatalkan dan tidak ada log approval baru. Jika dua approval bersaing untuk satu slot, konflik transaksi dapat dikembalikan sebagai HTTP 409 tanpa melakukan retry otomatis. Pengiriman lamaran dan pencatatan log submission juga atomik; perubahan kuota opportunity menggunakan transaksi tersendiri untuk melindungi batas anggota.

## 7. REST API

Base URL default: `http://localhost:3000/api`. Semua endpoint di bawah memakai JWT (`Authorization: Bearer <token>`) kecuali health, register, dan login. Request body menggunakan JSON jika diperlukan.

| Method | Path relatif terhadap `/api` | Fungsi |
| --- | --- | --- |
| GET | `/health` | Health check API |
| POST | `/auth/register` | Registrasi |
| POST | `/auth/login` | Login dan mendapatkan token |
| GET | `/users/me` | Profil dan skill pengguna |
| PATCH | `/users/me` | Ubah profil |
| GET | `/skills` | Katalog skill |
| POST | `/users/me/skills` | Tambah skill dan level |
| DELETE | `/users/me/skills/:skillId` | Hapus skill dari profil |
| GET | `/opportunities` | Daftar kesempatan (search, filter, sort, pagination) |
| GET | `/opportunities/categories` | Pilihan kategori sesuai cakupan discovery/mine |
| POST | `/opportunities` | Buat kesempatan |
| GET | `/opportunities/:id` | Detail kesempatan dan konteks pengguna |
| PATCH | `/opportunities/:id` | Ubah kesempatan sendiri |
| DELETE | `/opportunities/:id` | Hapus kesempatan sendiri |
| GET | `/opportunities/:id/applications` | Daftar pelamar, hanya owner |
| POST | `/opportunities/:id/applications` | Kirim lamaran dengan `message` berisi referensi CV |
| GET | `/applications/me` | Lamaran pengguna saat ini |
| PATCH | `/applications/:applicationId/status` | Mulai review, approve, reject |
| GET | `/teams` | Daftar tim yang dimiliki/diikuti |
| GET | `/teams/:opportunityId` | Detail tim, roster, kuota, log sesuai hak akses |
| GET | `/goals/opportunity-options` | Pilihan opportunity untuk goal |
| GET | `/goals` | Daftar goal milik pengguna |
| POST | `/goals` | Buat goal |
| GET | `/goals/:goalId` | Detail goal dan task |
| PATCH | `/goals/:goalId` | Ubah goal |
| DELETE | `/goals/:goalId` | Hapus goal |
| POST | `/goals/:goalId/tasks` | Buat task |
| PATCH | `/goals/:goalId/tasks/:taskId` | Ubah task/status |
| DELETE | `/goals/:goalId/tasks/:taskId` | Hapus task |
| GET | `/dashboard` | Ringkasan dan filter kategori/status lamaran |

### Daftar utama

`GET /api/opportunities` mendukung `q`, `category`, `skill`, `mine=true`, `sort`, `page`, dan `pageSize`. Sorting: `newest`, `oldest`, `title_asc`, `title_desc`. Default halaman 1 dengan 9 item; maksimal page size 50. Backend menerapkan filter sebelum pagination menggunakan `where`, `orderBy`, `skip`, `take`, dan `count` Prisma. Response berisi `data` dan `meta` (`page`, `pageSize`, `total`, `totalPages`).

Contoh: `GET /api/opportunities?skill=Python&sort=newest&page=1&pageSize=9`.

Dropdown yang berasal dari data dinamis menggunakan endpoint backend (katalog skill, kategori discovery, pilihan opportunity, dan pilihan filter dashboard). Pilihan enum/sort/semester yang tetap didefinisikan pada frontend dan divalidasi oleh backend ketika digunakan sebagai input API. Discover skill filter juga memuat nilai skill lama yang ada pada hasil yang sedang ditampilkan.

Kode respons umum: 200 berhasil, 201 data dibuat, 204 berhasil tanpa body, 400 input tidak valid, 401 tidak terautentikasi, 403 tidak berhak, 404 tidak ditemukan, 409 konflik/aturan bisnis, 500 kesalahan server. Tidak semua endpoint memakai seluruh kode tersebut.

## 8. Frontend dan dashboard

| Route | Halaman |
| --- | --- |
| `/login` | Login/register |
| `/profile` | Profil dan skill |
| `/opportunities` | Discover, kesempatan sendiri, lamaran sendiri, modal detail dan form |
| `/teams` | Daftar tim |
| `/teams/:opportunityId` | Detail tim dan review lamaran |
| `/goals` | Daftar goal dan form |
| `/goals/:goalId` | Detail goal dan task |
| `/dashboard` | Dashboard monitoring |

React Router menggunakan parameter URL pada detail tim dan goal (`useParams`). Detail opportunity menggunakan modal. Komponen menerima props dan menggunakan `useState` serta `useEffect`. Request dilakukan dengan Fetch API melalui `services/api.js`. UI menampilkan loading, empty state, error, dan pesan validasi API.

**Dashboard:** `GET /api/dashboard?category=...&status=...` mengambil seluruh application milik pengguna yang memenuhi filter untuk menghitung total, distribusi status, dan kategori. Recent applications adalah query terpisah yang dibatasi lima item; jumlah ini tidak membatasi agregasi. Overview utama tidak berubah karena filter laporan lamaran. Auto-refresh menggunakan interval 30 detik dengan cleanup ketika komponen unmount; manual refresh juga tersedia.

**Goal progress:** `round(completedTasks / totalTasks × 100)`; 0% jika belum ada task. Persentase dihitung dari task, bukan disimpan sebagai kolom terpisah.

**Skill Match:** `round(matchedSkills / uniqueRequiredSkills × 100)`. Nama dibandingkan setelah trim dan lowercase; level skill tidak dihitung. Bila tidak ada required skills, UI tidak menampilkan persentase. Bila data profil gagal dimuat, UI tidak menampilkan angka 0% yang menyesatkan. Perhitungan terjadi pada frontend dan tidak memengaruhi approval.

## 9. Cara menjalankan aplikasi (localhost)

Prasyarat: Git, Node.js 22 LTS atau 24 LTS beserta npm (lingkungan pengembangan sebelumnya menggunakan Node 24), PostgreSQL lokal atau database Neon, dan koneksi internet jika menggunakan Neon. Perintah berikut ditulis untuk PowerShell Windows.

### A. Clone repository

```powershell
git clone https://github.com/t4rouuu/Final-Project-PEMWEB-PATHMATE-.git
cd Final-Project-PEMWEB-PATHMATE-
```

Jika repository sudah ada di laptop, gunakan folder tersebut dan pastikan versi kode telah disepakati bersama anggota kelompok.

### B. Backend dan database

```powershell
cd backend
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Edit `backend/.env` menggunakan koneksi database yang benar:

```dotenv
DATABASE_URL="postgresql://USER:PASSWORD@YOUR-NEON-POOLER-HOST/DB_NAME?sslmode=require"
DIRECT_URL="postgresql://USER:PASSWORD@YOUR-NEON-HOST/DB_NAME?sslmode=require"
JWT_SECRET="replace-with-a-random-secret-at-least-32-characters"
PORT=3000
FRONTEND_URL="http://localhost:5173,http://127.0.0.1:5173"
```

Untuk Neon, gunakan pooled URL untuk runtime dan direct URL untuk migrasi. Untuk PostgreSQL lokal, buat database terlebih dahulu dan gunakan URL lokal yang sesuai pada keduanya. Buat JWT secret acak, misalnya dengan `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Jangan commit `.env` atau membagikan kredensial di README. Jika berganti database, logout lalu login kembali agar token mengacu pada pengguna di database yang benar.

Periksa schema dan status migrasi pada database yang telah disepakati:

```powershell
npm run db:validate
npx prisma migrate status
```

**Hanya jika database tujuan belum memiliki seluruh migrasi**, terapkan migrasi yang tersedia. Untuk database baru atau katalog yang belum terisi, jalankan seed. Koordinasikan operasi ini dengan anggota kelompok bila database digunakan bersama; tidak perlu membuat ulang migrasi atau me-reset database.

```powershell
npx prisma migrate deploy
npm run db:seed
```

Generate Prisma Client dan jalankan backend:

```powershell
npm run db:generate
npm run dev
```

Periksa `http://localhost:3000/api/health`; respons yang diharapkan adalah `{"status":"ok"}`. Health check ini memeriksa HTTP server, bukan seluruh koneksi dan fungsi database.

### C. Frontend

Buka terminal kedua di root repository:

```powershell
cd frontend
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm run dev
```

Pastikan `frontend/.env` mengarah ke `VITE_API_BASE_URL=http://localhost:3000/api`. Buka `http://localhost:5173`, lalu register/login menggunakan akun demo. Jika Vite menggunakan port lain, sesuaikan konfigurasi CORS pada backend.

Pemeriksaan build frontend (opsional):

```powershell
npm run build
```

## 10. Pengujian dan bukti

### 10.1 Hasil pengujian pengembangan yang tercatat

Ringkasan berikut berasal dari laporan milestone pengembangan 13–15 Desember 2026. Pengujian API sebelumnya menggunakan fixture sintetis pada database pengembangan yang saat itu terisolasi; fixture dibersihkan setelah pengujian. Hasil historis ini bukan klaim bahwa seluruh skenario telah dijalankan ulang pada versi final.

| ID / sumber | Skenario | Hasil tercatat |
| --- | --- | --- |
| M2 | Approval berhasil | Status APPROVED, anggota tim dan approval log dibuat |
| M2 RB | Insert TeamMember gagal karena unique constraint setelah update status | HTTP 409; status tetap UNDER_REVIEW, updatedAt tidak berubah, tidak ada APPROVED log baru |
| M2 C1–C3 | Dua approval bersamaan untuk satu slot | Dalam tiga percobaan, satu HTTP 200 dan satu 409; hanya satu anggota dan satu log approval |
| M2 CB1–CB3 | Approval bersamaan dengan penurunan kuota 2 → 1 | Penurunan kuota berhasil dan approval 409 dalam tiga percobaan; jumlah approved tidak melampaui kuota |
| M4 T1–T6 | Goal/task CRUD, perhitungan progres, ownership | PASS; termasuk 0%, 25%, 50%, 100%, 67% setelah task dibuka kembali; pengguna lain 403 |
| M5 T3–T6 | Dashboard kategori/status dan semua record | Total 7 lamaran, recent 5; PENDING 2, UNDER_REVIEW 1, APPROVED 2, REJECTED 2; kategori A 4, B 3; filter terpisah/gabungan PASS |
| M5 T11 | Dashboard setelah approval dan task selesai | Progres keseluruhan 60% → 80%; status dan jumlah tim diperbarui pada fetch berikutnya |
| M6.2B T1–T6 | Pagination, filter, sorting | 12 opportunity dibagi 9 + 3, tanpa duplikasi pada data uji; total dan filter cocok dengan database |
| M6.2B T11 | Duplicate application, kuota penuh, perubahan status tidak sah | HTTP 409; anggota dan approval log tidak bertambah |
| M6.2G | Build frontend dan git diff check | PASS; Skill Match diperiksa secara statis. Custom logic tests tidak dijalankan; verifikasi browser belum tercatat |

Sumber internal pengembangan: laporan/review bundle M2, `M4-review-bundle.txt`, `M5-review-bundle.txt`, `M6.2B-review-bundle.txt`, dan `M6.2G-review-bundle.txt`. Lampirkan hanya bukti yang telah diperiksa dan disanitasi dari informasi sensitif apabila ingin menyertakan laporan asli pada repository.

### 10.2 Skenario wajib untuk bukti final melalui aplikasi

**Status:** menunggu hasil pengujian browser versi akhir dan tangkapan layar asli. Tabel ini adalah panduan pelaksanaan, bukan hasil uji yang diklaim lulus. Gunakan akun demo dan data sintetis yang disepakati kelompok; jangan mengubah data mahasiswa lain.

| ID | Langkah uji | Hasil yang diharapkan | Hasil aktual / bukti |
| --- | --- | --- | --- |
| U1 – alur berhasil | A membuat opportunity; B melamar dengan referensi CV; A mulai review dan approve; B membuka Tim Saya; refresh halaman | PENDING → UNDER_REVIEW → APPROVED, B menjadi anggota, kuota dan log sesuai, data tetap tersimpan | Belum dicatat |
| U2 – positive case | Applicant lain melamar pada kesempatan terbuka; owner review dan reject; buat goal dan task lalu tandai selesai | REJECTED tanpa anggota baru; log tercatat; progres goal sesuai task | Belum dicatat |
| U3 – negative case | Coba lamaran duplikat, atau setujui applicant kedua pada kesempatan dengan satu slot yang sudah terisi | UI menolak/menonaktifkan aksi sesuai aturan; jika request konflik dikirim, API 409; data tidak berubah | Belum dicatat |
| U4 – dashboard | Siapkan lebih dari lima lamaran milik satu applicant; bandingkan seluruh daftar lamaran dengan total dashboard dan kategori/status terfilter; ubah status melalui owner lalu amati refresh | Total seluruh record cocok meski recent hanya lima; filter tepat; dashboard memperbarui data otomatis | Belum dicatat |
| U5 – daftar utama | Gunakan lebih dari sembilan opportunity yang terlihat; buka halaman berikutnya, gabungkan pencarian, filter skill/kategori, dan sorting | Hasil sesuai filter, metadata total benar, tidak ada pengulangan pada dataset yang tidak berubah | Belum dicatat |
| U6 – fitur tambahan | Atur skill profil, buka opportunity pengguna lain yang membutuhkan tiga skill (dua cocok); edit pilihan skill | Match 67%; pilihan dapat ditambah/dihapus; tidak memblokir lamaran | Belum dicatat |

Untuk U4, dashboard menghitung lamaran pengguna yang sedang login, bukan seluruh lamaran masuk milik owner. Data uji dan filter harus menggunakan cakupan pengguna yang sama. Bila negative case tidak dapat dipicu melalui tombol karena UI sudah menonaktifkannya, bukti API historis dapat melengkapi screenshot UI, dengan keterangan versi pengujian.

## 11. Tangkapan layar aplikasi

Bagian ini perlu dilengkapi menggunakan screenshot aktual aplikasi localhost. Simpan pada `docs/screenshots/` dan tambahkan link/Markdown image setelah file tersedia. Jangan memasang gambar mockup sebagai bukti pengujian.

| File yang disarankan | Isi tangkapan layar | Status |
| --- | --- | --- |
| `dashboard.png` | Ringkasan, filter, dan total lamaran | Belum dilampirkan |
| `profile.png` | Profil dan katalog skill akun demo | Belum dilampirkan |
| `discover.png` | Pencarian, filter, Skill Match, pagination | Belum dilampirkan |
| `application-review.png` | Lamaran UNDER_REVIEW | Belum dilampirkan |
| `team-approved.png` | Hasil APPROVED, roster, kuota, activity log | Belum dilampirkan |
| `negative-case.png` | Aksi yang ditolak atau pesan error yang benar | Belum dilampirkan |
| `goal-planner.png` | Goal, task, dan progres | Belum dilampirkan |
| `dashboard-filtered.png` | Total terfilter dan daftar recent | Belum dilampirkan |

Contoh sintaks setelah file benar-benar ada: `![Dashboard PATHMATE](docs/screenshots/dashboard.png)`. Gunakan akun demo, dan jangan memperlihatkan password, token JWT, connection string, atau data pribadi yang tidak diperlukan.

## 12. Kesesuaian ketentuan proyek akhir

| Ketentuan | Implementasi |
| --- | --- |
| Proses end-to-end dengan ≥4 status dan percabangan | Application → review → approved/rejected (Bagian 4) |
| PostgreSQL + Prisma, ≥4 tabel, parent-detail, many-to-many, ERD/migration/seed | 9 tabel dan relasi eksplisit (Bagian 5) |
| Aturan bisnis backend dan transaksi atomik dengan log/rollback | Approval, kuota, unique constraint, transaksi Serializable (Bagian 6) |
| Express CRUD, pencarian, filter, sort, pagination, dropdown | REST API dan opsi data dinamis (Bagian 7) |
| React, Router, Tailwind, detail parameter URL, form, Fetch, hooks, state UI | Halaman dan komponen (Bagian 8) |
| Dashboard kategori/status dan pembaruan otomatis | Agregasi semua record sesuai filter, refresh 30 detik (Bagian 8) |
| README, kontribusi dan bukti uji | Bagian Anggota Kelompok dan Bagian 9–11; hasil uji final dan screenshot perlu dilengkapi sebelum pengumpulan |

## 13. Batasan scope

PATHMATE adalah MVP akademik untuk demo localhost, bukan layanan produksi ITS. Tidak terdapat integrasi myITS, penyimpanan file CV, atau rekomendasi berbasis AI. Skill Match hanya mencerminkan kesamaan nama skill, bukan verifikasi kompetensi atau peluang diterima. Penggunaan Neon memerlukan koneksi internet. Pilihan data skill mengikuti katalog dan nilai legacy yang masih ditampilkan; belum ada pengelolaan katalog skill umum oleh pengguna.

---

Repository: [PATHMATE](https://github.com/t4rouuu/Final-Project-PEMWEB-PATHMATE-). Dokumentasi ini mengikuti implementasi pada commit `23bda062b15c9fdad3e6060da657364144932a8e` (15 Desember 2026). README di masing-masing folder yang lebih lama dapat digunakan sebagai referensi historis; gunakan README utama ini untuk alur setup dan daftar endpoint versi terintegrasi.

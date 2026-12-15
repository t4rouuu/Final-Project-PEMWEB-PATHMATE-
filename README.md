# PATHMATE

**Student Growth & Opportunity Platform**  
*Find opportunities. Plan your growth. Build together.*

Laporan Final Project Pemrograman Web (ET234305) · Semester 3  
Departemen Teknologi Informasi — Institut Teknologi Sepuluh Nopember (ITS)

## Anggota kelompok

| Nama | NRP | Modul dan tanggung jawab presentasi |
| --- | --- | --- |
| A. Algifari Rantiga Isdar | 5027251112 | Authentication, Profile & Skills, Dynamic Navbar Initials, Dashboard |
| Danish Faeyza Rusmawan | 5027251028 | Opportunity Management, Discovery, Skill Picker & Match, Create Shortcut, Application Submission |
| Marvelino Davas | 5027251085 | Application Processing, Business Rules & Transaction, Team Management, Activity Log, Goal & Task Management |

Analisis, rancangan database, ERD dan pengujian dibagi sesuai modul; integrasi, UI/UX dan dokumentasi dikoordinasikan bersama. Tanggung jawab presentasi tidak identik dengan seluruh riwayat implementasi: Marvelino juga mengerjakan Dashboard, penyempurnaan Opportunity dan refinement frontend terakhir. Seluruh anggota memahami arsitektur dan ERD sistem.

**Navigasi laporan:** [Latar belakang](#1-latar-belakang) · [Arsitektur](#2-arsitektur-sistem) · [ERD](#3-database-dan-erd) · [Proses bisnis](#4-proses-bisnis) · [Implementasi](#5-implementasi-dan-alur-aplikasi) · [Pengujian](#6-pengujian) · [Kesimpulan](#7-kesimpulan) · [Lampiran](#lampiran-teknis)

---

## 1. Latar belakang

### Permasalahan

Informasi kompetisi, hackathon, dan proyek mahasiswa tersebar di berbagai kanal. Mahasiswa perlu menemukan kesempatan yang relevan dan rekan dengan kemampuan yang sesuai, sementara pemilik kesempatan perlu mengelola lamaran serta kuota tim secara terstruktur.

### Solusi

PATHMATE menghubungkan tiga aktivitas dalam satu aplikasi web:

| **Discover** | **Connect** | **Plan** |
| --- | --- | --- |
| Menemukan kesempatan melalui pencarian, filter dan Skill Match. | Mengirim lamaran, mengambil keputusan dan membentuk tim. | Mengelola target pribadi, task dan progres. |

**Target pengguna:** mahasiswa. Satu akun dapat menjadi **owner** pada kesempatan yang dibuatnya dan **applicant** pada kesempatan milik orang lain. Keduanya bukan jenis akun terpisah; hak akses ditentukan oleh relasi pengguna dengan data.

**Tujuan:** membantu discovery, rekrutmen tim dan perencanaan pengembangan diri, dengan monitoring melalui dashboard. Analisis ini merupakan dasar rancangan, bukan hasil survei pengguna.

## 2. Arsitektur sistem

```mermaid
flowchart LR
    U[Mahasiswa] --> F[React + Tailwind CSS]
    F -->|HTTP / JSON via Fetch API| B[Node.js + Express]
    B -->|Prisma ORM| D[(PostgreSQL / Neon)]
    D --> B
    B --> F
```

| Lapisan | Teknologi | Tanggung jawab |
| --- | --- | --- |
| Frontend | React 18, React Router 7, Tailwind CSS 3, Vite 6 | UI, form, routing, state, Fetch API |
| Backend | Node.js, Express 4 | REST API, autentikasi, otorisasi, validasi dan aturan bisnis |
| Database | PostgreSQL / Neon, Prisma 6.12 | Penyimpanan relasional, query, constraint dan transaksi |
| Authentication | JWT, bcryptjs | Token autentikasi dan hashing password |

Frontend berjalan di `localhost:5173`, backend di `localhost:3000`, dan database menggunakan PostgreSQL lokal atau Neon. Browser tidak mengakses database secara langsung.

**Alur request:** aksi pengguna → React → `services/api.js` → HTTP request → Express middleware dan router → Prisma → PostgreSQL → response JSON → pembaruan state React → UI.

## 3. Database dan ERD

Database menggunakan sembilan model. Diagram berikut menampilkan hubungan antarmodel; atribut lengkap tersedia pada ERD detail di bawahnya.

```mermaid
erDiagram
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

| Model | Fungsi | Relasi utama |
| --- | --- | --- |
| `User` | Akun dan profil | Owner, applicant, anggota, aktor log dan pemilik goal |
| `Skill` | Katalog skill | Terhubung ke UserSkill |
| `UserSkill` | Skill dan level pengguna | Junction User–Skill, PK gabungan |
| `Opportunity` | Kesempatan, syarat dan kuota | Owner dari User; induk Application dan TeamMember |
| `Application` | Lamaran dan status | Applicant dan opportunity |
| `TeamMember` | Keanggotaan setelah approval | User dan opportunity |
| `ActivityLog` | Riwayat proses lamaran | Aktor, opportunity, application opsional |
| `Goal` | Target pribadi | User; opportunity opsional |
| `Task` | Pekerjaan dalam goal | Goal sebagai induk |

**Keputusan desain:** `Goal`–`Task` merupakan one-to-many (parent-detail); `User`–`Skill` merupakan many-to-many melalui `UserSkill`. Lamaran dan keanggotaan dipisah karena tidak setiap pelamar diterima. Primary key gabungan dan unique constraint mencegah skill, lamaran, serta anggota ganda. Relasi opsional menggunakan `SetNull` sesuai skema, sedangkan relasi induk-detail yang relevan menggunakan `Cascade`.

Schema lengkap: [`backend/prisma/schema.prisma`](backend/prisma/schema.prisma).

<details>
<summary><strong>ERD lengkap — atribut, PK, FK, dan constraint</strong></summary>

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

</details>

<details>
<summary><strong>Migration dan seed</strong></summary>

Riwayat migrasi di [`backend/prisma/migrations`](backend/prisma/migrations):

| Migrasi | Isi |
| --- | --- |
| `20261212083130_init` | User, Skill, UserSkill |
| `20261212161000_opportunities_applications` | Opportunity dan Application |
| `20261213181233_member3_foundation` | UNDER_REVIEW, TeamMember, ActivityLog, Goal, Task |

[`seed.js`](backend/prisma/seed.js) mengisi sembilan skill awal: React.js, Tailwind CSS, PostgreSQL, UI/UX Design, Node.js, Prisma ORM, Express.js, Figma, dan Python. Seed menggunakan `upsert` berdasarkan nama unik sehingga dapat dijalankan kembali tanpa menduplikasi nama yang sama.

</details>

## 4. Proses bisnis

Proses inti PATHMATE adalah **Opportunity Application & Team Formation**: publikasi kesempatan, pengiriman lamaran, review, keputusan, dan pembentukan tim.

```mermaid
flowchart TD
    A[Owner membuat kesempatan] --> B[Applicant mengirim lamaran]
    B --> P[PENDING]
    P -->|Mulai review| R[UNDER_REVIEW]
    R --> D{Keputusan owner}
    D -->|Approve jika kuota tersedia| Y[APPROVED]
    D -->|Reject| N[REJECTED]
    Y --> T[Anggota tim dan activity log dibuat]
    N --> L[Activity log penolakan dibuat]
```

| Status | Makna |
| --- | --- |
| `PENDING` | Lamaran telah dikirim, belum direview |
| `UNDER_REVIEW` | Owner sedang meninjau lamaran |
| `APPROVED` | Lamaran diterima dan applicant menjadi anggota tim |
| `REJECTED` | Lamaran ditolak tanpa membuat anggota tim |

Empat status tersebut membentuk alur bercabang; `APPROVED` dan `REJECTED` adalah status akhir. Kesempatan memiliki status terpisah (`OPEN`/`CLOSED`). Kesempatan penuh, ditutup atau melewati tenggat tidak menerima lamaran baru. Owner tetap dapat memproses lamaran sebelumnya, dengan pengecekan kuota saat approval.

## 5. Implementasi dan alur aplikasi

**Studi kasus ilustratif — rekrutmen tim GEMASTIK.** Owner A memublikasikan kesempatan dengan satu slot rekrutmen. Applicant B dan C melamar sebelum kuota terisi. B diterima; C tidak dapat diterima ketika kuota penuh dan dapat ditolak. B kemudian menyusun goal persiapan lomba dan memantau dashboard pribadi. Angka pada contoh berikut adalah ilustrasi skenario, bukan bukti hasil uji final.

### 5.1 Authentication, Profile & Skills

Mahasiswa melakukan register/login, melengkapi profil, dan memilih skill dari katalog. Password di-hash menggunakan bcrypt; JWT digunakan pada request yang memerlukan autentikasi. Inisial Navbar diturunkan dari nama profil yang dimuat ketika token berubah dan diperbarui setelah profil berhasil disimpan.

| Alur | Implementasi |
| --- | --- |
| Login | Form React → `POST /api/auth/login` → validasi password → JWT → penyimpanan token dan navigasi |
| Profil dan skill | `GET/PATCH /api/users/me`, `GET /api/skills`, endpoint tambah/hapus skill |
| Tabel | `User`, `Skill`, `UserSkill` |
| Kode | [LoginPage](frontend/src/pages/LoginPage.jsx) · [ProfilePage](frontend/src/pages/ProfilePage.jsx) · [App](frontend/src/App.jsx) · [Navbar](frontend/src/components/Navbar.jsx) · [auth.js](backend/src/routes/auth.js) · [users.js](backend/src/routes/users.js) · [authenticate.js](backend/src/middleware/authenticate.js) |

> **Dokumentasi UI — Profil, skill, dan inisial pengguna.** Tangkapan layar belum dilampirkan.

<!-- ![Profil, skill, dan inisial pengguna](docs/screenshots/01-profile.png) -->

### 5.2 Opportunity Management

Owner A membuat kesempatan GEMASTIK dengan judul, deskripsi, kategori, required skills, deadline dan kuota satu anggota di luar owner. Opportunity dapat dibaca, diubah dan dihapus sesuai hak akses. Shortcut **Buat Kesempatan** di Navbar mengarah ke `/opportunities?create=1`; `useSearchParams` membuka form yang sudah ada lalu menghapus parameter menggunakan replace navigation. Tidak ada data baru sebelum submit.

| Alur | Implementasi |
| --- | --- |
| Create | Form → `POST /api/opportunities` → validasi backend → simpan opportunity dengan `ownerId` pengguna login |
| Read/update/delete | `GET/PATCH/DELETE /api/opportunities/:id`; perubahan hanya oleh owner |
| Tabel | `Opportunity`, `User` |
| Kode | [Navbar](frontend/src/components/Navbar.jsx) · [OpportunitiesPage](frontend/src/pages/OpportunitiesPage.jsx) · [opportunities.js](backend/src/routes/opportunities.js) |

> **Dokumentasi UI — Form dan publikasi kesempatan.** Tangkapan layar belum dilampirkan.

<!-- ![Form dan publikasi kesempatan](docs/screenshots/02-create.png) -->

### 5.3 Discovery, Skill Match & Application

B mencari kesempatan melalui tab Jelajahi. Search, filter, sorting dan pagination diproses backend; filter diterapkan sebelum `skip` dan `take`, dengan sembilan item per halaman secara default. Skill Picker mengambil pilihan dari katalog backend.

**Skill Match** adalah perbandingan nama skill, bukan seleksi otomatis. Misalnya B menguasai React.js dan PostgreSQL, sedangkan opportunity membutuhkan React.js, PostgreSQL dan Node.js: `round(2 / 3 × 100) = 67%`. Level skill tidak dihitung; indikator tidak membatasi hak untuk melamar.

B dan C mengirim referensi CV (nama atau tautan, bukan upload file). Backend memvalidasi status, tenggat, kuota, larangan melamar kesempatan sendiri dan duplikasi; lamaran berstatus `PENDING` serta log submission dibuat secara atomik.

| Alur | Implementasi |
| --- | --- |
| Discovery | `GET /api/opportunities` dengan query parameter, response `data` dan `meta` |
| Apply | `POST /api/opportunities/:id/applications` dengan body `message` berisi referensi CV |
| Tabel | `Opportunity`, `Application`, `UserSkill`, `Skill`, `ActivityLog` |
| Kode | [OpportunitiesPage](frontend/src/pages/OpportunitiesPage.jsx) · [api.js](frontend/src/services/api.js) · [opportunities.js](backend/src/routes/opportunities.js) |

> **Dokumentasi UI — Discovery, filter, Skill Match dan pagination.** Tangkapan layar belum dilampirkan.

<!-- ![Discovery, filter, Skill Match dan pagination](docs/screenshots/03-discover.png) -->

> **Dokumentasi UI — Lamaran dalam status PENDING.** Tangkapan layar belum dilampirkan.

<!-- ![Lamaran dalam status PENDING](docs/screenshots/04-application-pending.png) -->

### 5.4 Application Review & Decision

Owner A membuka Tim Saya dan detail tim, lalu memilih **Mulai review** sehingga status berubah menjadi `UNDER_REVIEW`. Owner meninjau profil, skill dan referensi CV sebelum memilih Terima atau Tolak. Membuka detail saja tidak mengubah status.

`PATCH /api/applications/:applicationId/status` menerima status tujuan. Backend memeriksa identitas owner dan transisi yang diizinkan. Applicant tidak dapat menyetujui lamarannya sendiri.

**Kode:** [TeamDetailPage](frontend/src/pages/TeamDetailPage.jsx) · [ApplicantReviewModal](frontend/src/components/ApplicantReviewModal.jsx) · [applications.js](backend/src/routes/applications.js).

> **Dokumentasi UI — Review pelamar dan pilihan keputusan.** Tangkapan layar belum dilampirkan.

<!-- ![Review pelamar dan pilihan keputusan](docs/screenshots/05-application-review.png) -->

### 5.5 Team Formation, Transaction & Activity Log

Ketika B diterima, tiga perubahan harus berhasil bersama: status `Application` menjadi APPROVED, `TeamMember` dibuat, dan `ActivityLog` mencatat approval. B dapat melihat tim yang diikuti. Owner tidak menghabiskan slot rekrutmen.

```mermaid
sequenceDiagram
    participant F as React / Team Detail
    participant E as Express API
    participant P as Prisma
    participant D as PostgreSQL
    F->>E: PATCH /api/applications/:id/status (APPROVED)
    E->>E: Verifikasi JWT dan input
    E->>P: Serializable transaction
    P->>D: Validasi owner, status, kuota
    P->>D: Update Application + insert TeamMember + insert ActivityLog
    D-->>P: Commit atau rollback
    P-->>E: Hasil transaksi atau error
    E-->>F: HTTP response dan JSON
    F->>F: Muat ulang data tim atau tampilkan error
```

| Aturan | Perlindungan di backend |
| --- | --- |
| Ownership | `opportunity.ownerId` harus sama dengan identitas JWT |
| Status | `allowedTransitions` dan conditional update pada status sebelumnya |
| Kuota | Hitung jumlah APPROVED dalam transaksi; C tidak dapat diterima jika slot sudah terisi |
| Atomicity | `prisma.$transaction()` memastikan update, anggota, dan log berhasil bersama atau dibatalkan |
| Concurrency | Isolation `Serializable`, unique constraint dan HTTP 409 jika konflik; tanpa retry otomatis |

Apabila insert `TeamMember` gagal setelah status diperbarui, perubahan status ikut dibatalkan. C masih dapat ditolak setelah kuota penuh, tanpa membuat anggota tambahan. Detail tim hanya tersedia bagi owner/anggota; daftar pelamar dan log detail bagi owner.

**Kode:** [applications.js](backend/src/routes/applications.js) · [teams.js](backend/src/routes/teams.js) · [TeamDetailPage](frontend/src/pages/TeamDetailPage.jsx).

> **Dokumentasi UI — Roster tim, kuota, dan activity log setelah approval.** Tangkapan layar belum dilampirkan.

<!-- ![Roster tim, kuota, dan activity log setelah approval](docs/screenshots/06-team-approved.png) -->

> **Dokumentasi UI — Aksi penerimaan tidak tersedia ketika kuota penuh.** Tangkapan layar belum dilampirkan.

<!-- ![Aksi penerimaan tidak tersedia ketika kuota penuh](docs/screenshots/07-negative-case.png) -->

### 5.6 Goal Planner & Task Management

B membuat goal Persiapan GEMASTIK dan dapat menautkannya ke opportunity secara opsional. Setiap goal memiliki task yang dapat dibuat, dibaca, diubah dan dihapus. Task memiliki status `PENDING`, `IN_PROGRESS`, dan `COMPLETED`.

**Progress = `round(completedTasks / totalTasks × 100)`.** Satu dari dua task selesai menghasilkan 50%; tanpa task progres 0%. Persentase dihitung dari status task, bukan disimpan sebagai kolom terpisah. Backend memvalidasi pemilik goal dan relasi task dengan goal.

| Alur | Implementasi |
| --- | --- |
| Goal | CRUD `/api/goals` dan `/api/goals/:goalId` |
| Task | POST/PATCH/DELETE endpoint task di bawah goal |
| Tabel | `Goal`, `Task` (parent-detail) |
| Kode | [GoalsPage](frontend/src/pages/GoalsPage.jsx) · [GoalDetailPage](frontend/src/pages/GoalDetailPage.jsx) · [goals.js](backend/src/routes/goals.js) |

> **Dokumentasi UI — Goal, task dan progres penyelesaian.** Tangkapan layar belum dilampirkan.

<!-- ![Goal, task dan progres penyelesaian](docs/screenshots/08-goal-planner.png) -->

### 5.7 Dashboard Monitoring

Dashboard B menampilkan kesempatan terbuka, lamaran miliknya, tim yang dimiliki/diikuti, goal, task, aktivitas dan distribusi kategori/status lamaran. Data diperbarui otomatis setiap 30 detik ketika halaman mounted; pengguna juga dapat refresh manual.

`GET /api/dashboard?category=...&status=...` menghitung seluruh lamaran keluar pengguna yang sesuai filter. Daftar recent dibatasi lima item, tetapi agregasi tidak dibatasi lima. Overview utama tidak ikut berubah ketika filter laporan lamaran diubah. Jika terdapat tujuh lamaran, total laporan tanpa filter tetap tujuh meskipun recent hanya menampilkan lima.

**Kode:** [DashboardPage](frontend/src/pages/DashboardPage.jsx) · [dashboard.js](backend/src/routes/dashboard.js).

> **Dokumentasi UI — Dashboard dan total seluruh lamaran.** Tangkapan layar belum dilampirkan.

<!-- ![Dashboard dan total seluruh lamaran](docs/screenshots/09-dashboard.png) -->

> **Dokumentasi UI — Dashboard setelah filter kategori dan status.** Tangkapan layar belum dilampirkan.

<!-- ![Dashboard setelah filter kategori dan status](docs/screenshots/10-dashboard-filtered.png) -->

## 6. Pengujian

Pengujian API selama pengembangan menggunakan data sintetis. Tabel berikut merangkum hasil yang tercatat; hasil historis tidak sama dengan pengujian ulang browser pada commit final.

| Skenario | Hasil pengembangan yang tercatat |
| --- | --- |
| Approval berhasil (M2) | APPROVED, anggota dan log dibuat |
| Rollback (M2) | Insert anggota sengaja dibuat konflik; HTTP 409, status tetap UNDER_REVIEW dan tidak ada approval log baru |
| Concurrency (M2) | Tiga percobaan dua approval untuk satu slot: satu 200 dan satu 409 pada setiap percobaan |
| Goal dan task (M4) | CRUD dan perubahan progres lulus; akses pengguna lain ditolak 403 |
| Dashboard (M5) | Total 7, recent 5; filter kategori/status sesuai; progres berubah 60% → 80% setelah pembaruan |
| Pagination dan negative case (M6.2B) | 12 data terbagi 9 + 3; konflik duplikasi/kuota/status menghasilkan 409 |
| Frontend final refinement (D3.8) | Build dan `git diff --check` dilaporkan lulus; browser belum terverifikasi dalam laporan |

**Status bukti akhir:** hasil browser versi final, persistensi setelah refresh, screenshot positive/negative case dan dashboard terfilter belum dilampirkan. Skenario pada Bagian 5 menjelaskan perilaku yang dirancang; bukti aktual perlu melengkapi laporan.

<details>
<summary><strong>Detail hasil pengujian historis dan sumber milestone</strong></summary>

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
| D3.8 | Build frontend setelah redesign, inisial Navbar, tab, shortcut dan dekorasi lingkaran | Dilaporkan PASS; build 2,98 detik, CSS 44,74 kB, JS 291,48 kB; `git diff --check` exit 0. Browser belum terverifikasi dalam laporan D3.8 |

Sumber internal pengembangan: laporan/review bundle M2, `M4-review-bundle.txt`, `M5-review-bundle.txt`, `M6.2B-review-bundle.txt`, `M6.2G-review-bundle.txt`, serta laporan implementasi D3.8. Lampirkan hanya bukti yang telah diperiksa dan disanitasi dari informasi sensitif apabila ingin menyertakan laporan asli pada repository.

</details>

<details>
<summary><strong>Checklist verifikasi versi akhir (hasil aktual belum dicatat)</strong></summary>

**Status:** menunggu hasil pengujian browser versi akhir dan tangkapan layar asli. Tabel ini adalah panduan pelaksanaan, bukan hasil uji yang diklaim lulus. Gunakan akun demo dan data sintetis yang disepakati kelompok; jangan mengubah data mahasiswa lain.

| ID | Langkah uji | Hasil yang diharapkan | Hasil aktual / bukti |
| --- | --- | --- | --- |
| U1 – alur berhasil | A membuat opportunity; B melamar dengan referensi CV; A mulai review dan approve; B membuka Tim Saya; refresh halaman | PENDING → UNDER_REVIEW → APPROVED, B menjadi anggota, kuota dan log sesuai, data tetap tersimpan | Belum dicatat |
| U2 – positive case | Applicant lain melamar pada kesempatan terbuka; owner review dan reject; buat goal dan task lalu tandai selesai | REJECTED tanpa anggota baru; log tercatat; progres goal sesuai task | Belum dicatat |
| U3 – negative case | Coba lamaran duplikat, atau setujui applicant kedua pada kesempatan dengan satu slot yang sudah terisi | UI menolak/menonaktifkan aksi sesuai aturan; jika request konflik dikirim, API 409; data tidak berubah | Belum dicatat |
| U4 – dashboard | Siapkan lebih dari lima lamaran milik satu applicant; bandingkan seluruh daftar lamaran dengan total dashboard dan kategori/status terfilter; ubah status melalui owner lalu amati refresh | Total seluruh record cocok meski recent hanya lima; filter tepat; dashboard memperbarui data otomatis | Belum dicatat |
| U5 – daftar utama | Gunakan lebih dari sembilan opportunity yang terlihat; buka halaman berikutnya, gabungkan pencarian, filter skill/kategori, dan sorting | Hasil sesuai filter, metadata total benar, tidak ada pengulangan pada dataset yang tidak berubah | Belum dicatat |
| U6 – fitur tambahan | Atur skill profil, buka opportunity pengguna lain yang membutuhkan tiga skill (dua cocok); edit pilihan skill | Match 67%; pilihan dapat ditambah/dihapus; tidak memblokir lamaran | Belum dicatat |
| U7 – Navbar | Login dua akun, refresh dan ubah nama; buka shortcut create dari Dashboard/Opportunities, tutup tanpa submit; buka Jelajahi biasa | Inisial sesuai akun; modal terbuka hanya melalui shortcut; tidak ada record baru sebelum submit | Belum dicatat |
| U8 – UI | Periksa mobile/desktop, tab, modal, keyboard focus, wave dan dekorasi panel | Kontrol dapat diakses; tidak ada overflow/cutoff yang mengganggu; tampilan sesuai rancangan | Belum dicatat |

Untuk U4, dashboard menghitung lamaran pengguna yang sedang login, bukan seluruh lamaran masuk milik owner. Data uji dan filter harus menggunakan cakupan pengguna yang sama. Bila negative case tidak dapat dipicu melalui tombol karena UI sudah menonaktifkannya, bukti API historis dapat melengkapi screenshot UI, dengan keterangan versi pengujian.

</details>

## 7. Kesimpulan

PATHMATE mengintegrasikan discovery, rekrutmen tim, target pengembangan diri dan monitoring. Proses lamaran memiliki empat status dengan percabangan keputusan, sedangkan transaksi dan validasi backend menjaga konsistensi pembentukan tim.

| Aspek proyek akhir | Implementasi |
| --- | --- |
| Analisis kebutuhan dan proses end-to-end | Discover, Connect, Plan; empat status lamaran dengan keputusan owner |
| Database relasional | Sembilan tabel, parent-detail, many-to-many, ERD, migration, seed |
| Business rules dan transaksi | Ownership, kuota, duplicate prevention, log, rollback dan concurrency |
| Express dan REST API | CRUD, search, filter, sort, server-side pagination, opsi data dinamis |
| React dan Tailwind | Routing, props, state, effects, Fetch, form, loading/empty/error states |
| Dashboard | Agregasi berdasarkan filter dan pembaruan otomatis |
| Dokumentasi dan pengujian | Laporan, source code, hasil historis; bukti UI versi akhir belum lengkap |

**Batasan:** PATHMATE merupakan MVP akademik untuk localhost, bukan sistem produksi ITS. Tidak ada integrasi myITS, upload berkas CV atau rekomendasi AI. Skill Match hanya membandingkan nama skill. Penggunaan Neon memerlukan koneksi internet.

---

## Lampiran teknis

Detail berikut melengkapi laporan tanpa mengganggu alur utama.

<details>
<summary><strong>A. Aturan bisnis backend</strong></summary>

Aturan berikut diterapkan di backend, bukan hanya dengan menyembunyikan tombol di frontend.

| Aturan | Implementasi |
| --- | --- |
| Status hanya boleh mengikuti alur yang sah | `allowedTransitions` di `applications.js` |
| Kuota diperiksa dari data tersimpan | Hitung application `APPROVED` dalam transaksi; cegah pengurangan `maxMembers` di bawah jumlah approved |
| Tindakan ganda/bertentangan dicegah | Unique constraint, conditional update berdasarkan status sebelumnya, transaksi Serializable |
| Hanya owner boleh mengambil keputusan | Bandingkan `opportunity.ownerId` dengan `request.userId` dari JWT |
| Lamaran baru harus valid | Bukan owner sendiri; kesempatan OPEN, belum lewat tenggat, belum penuh; referensi CV wajib |
| Akses data pribadi | Goal dan task hanya dapat dikelola pemilik; detail tim hanya untuk owner/anggota, daftar pelamar untuk owner |

</details>

<details>
<summary><strong>B. REST API dan parameter</strong></summary>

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

#### Daftar utama dan pagination

`GET /api/opportunities` mendukung `q`, `category`, `skill`, `mine=true`, `sort`, `page`, dan `pageSize`. Sorting: `newest`, `oldest`, `title_asc`, `title_desc`. Default halaman 1 dengan 9 item; maksimal page size 50. Backend menerapkan filter sebelum pagination menggunakan `where`, `orderBy`, `skip`, `take`, dan `count` Prisma. Response berisi `data` dan `meta` (`page`, `pageSize`, `total`, `totalPages`).

Contoh: `GET /api/opportunities?skill=Python&sort=newest&page=1&pageSize=9`.

Dropdown yang berasal dari data dinamis menggunakan endpoint backend (katalog skill, kategori discovery, pilihan opportunity, dan pilihan filter dashboard). Pilihan enum/sort/semester yang tetap didefinisikan pada frontend dan divalidasi oleh backend ketika digunakan sebagai input API. Discover skill filter juga memuat nilai skill lama yang ada pada hasil yang sedang ditampilkan.

Kode respons umum: 200 berhasil, 201 data dibuat, 204 berhasil tanpa body, 400 input tidak valid, 401 tidak terautentikasi, 403 tidak berhak, 404 tidak ditemukan, 409 konflik/aturan bisnis, 500 kesalahan server. Tidak semua endpoint memakai seluruh kode tersebut.

</details>

<details>
<summary><strong>C. Frontend dan struktur repository</strong></summary>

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

**Penyempurnaan antarmuka:** shared CSS classes untuk hero, badge, alert, tombol, tab dan focus state; layout ringkas; background wave mengikuti tinggi halaman; panel navy dengan dekorasi lingkaran. Dynamic Navbar Initials menggunakan state dan props di `App.jsx`, sementara shortcut create menggunakan `useSearchParams` di `OpportunitiesPage.jsx`. Tidak ada endpoint atau skema database baru untuk kedua fitur ini.

#### Struktur direktori utama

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

</details>

<details>
<summary><strong>D. Cara menjalankan aplikasi</strong></summary>

Prasyarat: Git, Node.js 22 LTS atau 24 LTS beserta npm (lingkungan pengembangan sebelumnya menggunakan Node 24), PostgreSQL lokal atau database Neon, dan koneksi internet jika menggunakan Neon. Perintah berikut ditulis untuk PowerShell Windows.

#### A. Clone repository

```powershell
git clone https://github.com/t4rouuu/Final-Project-PEMWEB-PATHMATE-.git
cd Final-Project-PEMWEB-PATHMATE-
```

Jika repository sudah ada di laptop, gunakan folder tersebut dan pastikan versi kode telah disepakati bersama anggota kelompok.

#### B. Backend dan database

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

#### C. Frontend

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

</details>

---

Repository: [PATHMATE](https://github.com/t4rouuu/Final-Project-PEMWEB-PATHMATE-). Basis implementasi: commit `a83a109a220b0e9d6afe3483f576092c11c40c02` (15 Desember 2026). README utama ini menjadi referensi versi terintegrasi.

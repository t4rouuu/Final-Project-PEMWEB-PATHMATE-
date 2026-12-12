# PATHMATE frontend

Frontend React untuk User Management dan Opportunity Management, melanjutkan mockup pada folder `stitch_pathmate_student_opportunity_platform/`.

## Struktur sumber

- `src/pages/` — halaman Login/Register, Profile/Skills, dan discovery/kesempatan/lamaran.
- `src/components/` — komponen yang dipakai ulang.
- `src/services/api.js` — request Fetch API ke backend.
- `src/styles/` — stylesheet Tailwind.

## Menjalankan aplikasi

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

Atur `VITE_API_BASE_URL` di `.env` sesuai alamat API Express kelompok. Nilai default adalah `http://localhost:3000/api`.

## Kontrak API yang digunakan

Semua request JSON. Endpoint profil, skill, kesempatan, dan lamaran membutuhkan `Authorization: Bearer <JWT>`.

| Method | Endpoint | Request / response utama |
| --- | --- | --- |
| `POST` | `/auth/register` | `{ fullName, department, email, password }` → `{ token, user }` |
| `POST` | `/auth/login` | `{ email, password }` → `{ token, user }` |
| `GET` | `/users/me` | → user dengan `fullName`, `email`, `nrp`, `department`, `semester`, `bio`, `portfolioUrl`, dan `skills` |
| `PATCH` | `/users/me` | Update field profil |
| `GET` | `/skills` | Daftar skill `{ id, name }[]` atau `{ data: [...] }` |
| `POST` | `/users/me/skills` | `{ skillId, level }` → skill yang ditambahkan |
| `DELETE` | `/users/me/skills/:skillId` | Menghapus skill milik pengguna saat ini |
| `GET` | `/opportunities` | Discovery dengan pencarian, filter kategori/skill, dan `mine=true` |
| `POST` | `/opportunities` | `{ title, description, category, requiredSkills?, location?, deadline?, maxMembers? }` |
| `GET` | `/opportunities/:id` | Membaca detail dan status lamaran pengguna |
| `PATCH` / `DELETE` | `/opportunities/:id` | Mengubah atau menghapus kesempatan milik sendiri |
| `GET` | `/opportunities/:id/applications` | Melihat pelamar pada kesempatan milik sendiri |
| `POST` | `/opportunities/:id/applications` | `{ message? }` → mengirim lamaran |
| `GET` | `/applications/me` | Melihat lamaran yang dikirim pengguna |

Error API sebaiknya menggunakan `{ message, errors? }`; `errors` dapat memetakan nama field ke pesan validasi. Endpoint, nama field, dan bentuk response dapat disesuaikan bersama anggota backend melalui `src/services/api.js`.

Token disimpan di `sessionStorage` secara default jika pengguna menonaktifkan “Keep me signed in”, atau di `localStorage` jika diaktifkan. Aplikasi tidak menganggap request sukses ketika server tidak tersedia; pesan error ditampilkan di halaman.

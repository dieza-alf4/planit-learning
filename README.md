# PlanIt — Perencana dan Pemantau Belajar Berbasis Prioritas Otomatis untuk Mahasiswa

Aplikasi web **Laravel 13** (Blade + Session Auth + Sanctum REST API) untuk membantu mahasiswa memprioritaskan tugas kuliah secara objektif, menyusun jadwal belajar mingguan otomatis berdasarkan jam kosong, dan memantau progres penyelesaian tugas.

## Fitur Utama

1. **Perhitungan Prioritas Otomatis (F1)**
   - Rumus: `Skor = (Bobot Nilai % × Faktor Urgensi) + (5 × Skala Kesulitan 1–3)`
   - Kategori otomatis: **Kritis** (`≥ 60`), **Penting** (`30–59`), dan **Aman** (`< 30`).
   - Dilengkapi transparansi 4 langkah perhitungan dan peringkat prioritas.
2. **Jadwal Belajar Mingguan Otomatis (F2)**
   - Pengaturan jam kosong per hari (`Sen`–`Min`) dan batas jam belajar harian.
   - Alokasi sesi belajar otomatis berdasarkan skor prioritas tertinggi + deteksi beban berlebih.
3. **Dashboard Progres & Pengingat (F3)**
   - Ringkasan metrik tugas (**Selesai**, **Terlambat**, **Berisiko terlambat**), grafik SVG interaktif, serta pengingat **H-3** dan **H-1**.

## Persyaratan Sistem

- **PHP `^8.3`** (ekstensi `pdo_sqlite`, `sqlite3`, `mbstring`, `openssl`, `fileinfo`)
- **Composer**
- **Git**
- *(Opsional)* **Laragon** / **MySQL** jika ingin menggunakan database MySQL sebagai pengganti SQLite.

## Cara Instalasi (Setelah `git clone`)

Jalankan perintah berikut di dalam folder `planit-laravel`:

```powershell
# 1. Install dependensi PHP
composer install

# 2. Salin file konfigurasi environment
copy .env.example .env

# 3. Generate application key
php artisan key:generate

# 4. Buat file database SQLite (jika menggunakan SQLite default)
New-Item -ItemType File -Path database/database.sqlite -Force

# 5. Jalankan migrasi tabel dan seeder akun demo
php artisan migrate --seed

# 6. Jalankan server lokal
php artisan serve
```

Buka browser dan akses `http://localhost:8000`.

### Akun Demo
- **Email:** `mahasiswa@planit.ac.id`
- **Kata Sandi:** `password123`

*(Anda juga dapat mendaftarkan akun baru melalui halaman `/register` — akun baru akan dimulai dengan daftar mata kuliah dan tugas yang kosong).*

## Endpoint REST API

Semua endpoint di bawah `/api/*` (selain `/api/register` dan `/api/login`) dilindungi oleh **Laravel Sanctum** (mendukung Bearer Token maupun Cookie Session):

| Method | Endpoint | Keterangan |
| :--- | :--- | :--- |
| `POST` | `/api/register` | Registrasi user baru |
| `POST` | `/api/login` | Login dan mendapatkan token Sanctum |
| `POST` | `/api/logout` | Logout & hapus token |
| `GET` | `/api/me` | Data user yang sedang login |
| `GET` | `/api/state` | Seluruh state PlanIt (`courses`, `tasks`, `availability`, `reminders`, `schedule`, `stats`) |
| `GET` | `/api/schedule` | Jadwal belajar mingguan (F2) |
| `GET` | `/api/dashboard` | Statistik progres & pengingat (F3) |
| `POST` | `/api/reset-demo` | Reset data user ke data contoh demo |
| `GET/POST/PUT/DELETE` | `/api/courses` | CRUD Mata Kuliah |
| `GET/POST/PUT/DELETE` | `/api/tasks` | CRUD Tugas |
| `PATCH` | `/api/tasks/{task}/toggle` | Toggle status selesai tugas |
| `POST` | `/api/tasks/preview-priority` | Pratinjau skor prioritas (F1) |
| `GET/PUT` | `/api/availability` | Pengaturan jam kosong mingguan |
| `GET/PUT` | `/api/reminders` | Pengaturan pengingat H-3 / H-1 |

## Menjalankan Pengujian

```powershell
php artisan test
```

# NusaPulse (Laravel)

Pemantau harga pangan harian Indonesia. NusaPulse menarik harga eceran dari PIHPS Bank Indonesia, menyimpan cuaca dari tiga sumber, mendeteksi lonjakan harga, lalu menjelaskan kemungkinan penyebabnya sebagai **hipotesis**, bukan kesimpulan.

Ini adalah migrasi dari versi Python (FastAPI + DuckDB + React) ke Laravel 13 + Inertia React.

## Stack

- Laravel 13, PHP 8.4+
- Inertia v3 + React + TypeScript, Tailwind v4, shadcn/ui, recharts
- Fortify (login, 2FA, passkey), Sanctum (token API baca saja)
- SQLite secara default (bisa MySQL), antrean `database`
- Pest untuk tes

## Kebutuhan

- PHP **8.4 atau lebih baru**. PHP 8.2 bawaan XAMPP tidak cukup; Composer akan menolak. Di Windows paling mudah pakai [Laravel Herd](https://herd.laravel.com).
- Composer 2
- Node.js 20+ dan npm

## Menjalankan

```bash
composer install
npm install
cp .env.example .env
php artisan key:generate
php artisan migrate --seed
npm run build
```

Isi data, pilih salah satu:

```bash
php artisan nusapulse:ingest            # tarik data asli (butuh internet)
php artisan nusapulse:demo --days=90    # data contoh, tanpa internet
php artisan nusapulse:import-wfp        # riwayat bulanan WFP (HDX), opsional
```

Jalankan aplikasi:

```bash
php artisan dev          # proses pengembangan (server dan vite)
```

Pastikan juga `php artisan queue:work` berjalan (tombol tarik manual dan notifikasi pantauan memakai antrean). `php artisan schedule:work` menjalankan jadwal: tarik data harian 06:30 WIB dan WFP tiap tanggal 20.

### Akun bawaan (dari seeder)

| Peran | Email | Kata sandi |
|---|---|---|
| Admin | admin@nusapulse.test | password |
| Pengguna | pengguna@nusapulse.test | password |

Ganti lewat `NUSAPULSE_ADMIN_EMAIL` dan `NUSAPULSE_ADMIN_PASSWORD` di `.env` sebelum `migrate --seed`.

### Opsi perintah ingest

```bash
php artisan nusapulse:ingest --source=BI_PIHPS --source=BMKG   # sumber tertentu
php artisan nusapulse:ingest --days=30                         # panjang riwayat
php artisan nusapulse:ingest --no-ai                           # penjelasan berbasis aturan saja
php artisan nusapulse:import-wfp --file=path/ke/wfp.csv        # CSV lokal
```

## Fitur

| Halaman | Isi |
|---|---|
| Dasbor | Ringkasan harga, grafik per komoditas dan wilayah, cuaca, anomali terbaru |
| Harga | Tabel harga dengan filter, ekspor CSV mengikuti filter |
| Bandingkan | Peringkat antarwilayah, selisih tertinggi dan terendah, riwayat 5 tahun WFP |
| Anomali | Daftar lonjakan dan detailnya, dengan penjelasan berlabel hipotesis |
| Tanya Data | Pertanyaan bahasa biasa menjadi kueri aman (Gemini kalau ada kunci, parser lokal kalau tidak) |
| Sumber | Kesehatan setiap sumber: terakhir sukses, status, jumlah baris |
| Pantauan | Watchlist dengan ambang harga; notifikasi di aplikasi dan email |
| Token API | Buat dan cabut token Sanctum baca saja |
| Admin | Riwayat pipeline dan tombol tarik manual, karantina, alias wilayah, master komoditas dan wilayah |

Pengguna biasa tidak melihat menu Admin; rutenya mengembalikan 403.

### Karantina

Baris yang gagal validasi (wilayah tak dikenal, harga di luar rentang, satuan salah, tanggal rusak) masuk karantina dan tidak menyentuh data utama. Admin bisa:

- **Proses ulang**: validasi ulang baris dengan data master saat ini. Contoh: tambahkan alias "Kodya Bandung" untuk Kota Bandung, lalu proses ulang; baris yang tadinya `UNMAPPED_REGION` akan lolos dan metrik dibangun ulang. Kalau masih gagal, alasannya ditampilkan.
- **Tolak**: tandai baris sebagai ditolak dengan catatan.

## Sumber data

| Sumber | Isi | Kunci |
|---|---|---|
| PIHPS Bank Indonesia (bi.go.id) | Harga eceran harian per kota dan kabupaten | Tidak |
| Mirror PIHPS | Cadangan bila BI kosong atau gagal | Tidak |
| WFP via HDX | Harga pangan bulanan Indonesia, riwayat panjang | Tidak |
| Open-Meteo | Cuaca harian | Tidak |
| NASA POWER | Curah hujan dan suhu (tertinggal sekitar 3 hari) | Tidak |
| BMKG | Prakiraan cuaca | Tidak |
| Google News RSS | Berita terkait untuk konteks penjelasan | Tidak |
| Gemini | Penjelasan anomali dan parser Tanya Data | `GEMINI_API_KEY` (opsional) |

Panel Harga Bapanas dan SP2KP Kemendag tidak dipasang karena butuh kunci atau akses resmi yang tidak tersedia publik.

Catatan: Kab. Deli Serdang saat ini tidak punya data di PIHPS BI, jadi halamannya menampilkan keadaan kosong.

## API

Buat token di menu **Token API**. Token hanya punya kemampuan `read`, dibatasi 60 permintaan per menit.

```bash
curl -H "Authorization: Bearer TOKEN_ANDA" \
     -H "Accept: application/json" \
     "http://localhost:8000/api/v1/prices?commodity=1&region=2&from=2026-12-01&to=2026-12-17"
```

| Endpoint | Isi |
|---|---|
| `GET /api/v1/prices` | Metrik harga. Filter: `commodity`, `region` (id), `from`, `to` (Y-m-d), `anomaly` |
| `GET /api/v1/anomalies` | Hanya baris anomali, beserta penjelasannya (`is_hypothesis: true`) |
| `GET /api/v1/commodities` | Daftar komoditas |
| `GET /api/v1/regions` | Daftar wilayah |

Tanpa token: 401. Token tanpa kemampuan `read`: 403.

## Konfigurasi

- **MySQL**: ubah `DB_CONNECTION=mysql` dan isi `DB_HOST`, `DB_DATABASE=nusapulse`, `DB_USERNAME`, `DB_PASSWORD`, lalu `php artisan migrate --seed`.
- **Email**: default `MAIL_MAILER=log`, jadi email peringatan dan reset sandi tertulis di `storage/logs/laravel.log`.
- **Gemini**: isi `GEMINI_API_KEY`. Tanpa kunci, penjelasan memakai aturan dan Tanya Data memakai parser lokal. `NUSAPULSE_MAX_AI_CALLS` membatasi panggilan per run.
- `NUSAPULSE_HISTORY_DAYS` mengatur panjang riwayat default untuk ingest.

## Perbaikan dari versi Python

- Perbandingan harian membandingkan dengan hari bursa sebelumnya, jadi Senin tidak lagi dibandingkan dengan Minggu yang kosong.
- Perubahan mingguan memakai tanggal terdekat dalam toleransi, dan kosong kalau tidak ada data pembanding, bukan nol palsu.
- Data BI resmi diutamakan di atas mirror, dan data SEED diabaikan begitu data asli ada.
- Satuan yang salah (misalnya liter) dan nilai cuaca di luar rentang masuk karantina; nilai kosong NASA (-999) dibuang saat parsing.
- Nama wilayah dicocokkan lewat alias yang dinormalisasi ("Kota  Surabaya." cocok, "Surakarta" tidak tertukar dengan Surabaya).
- Satu sumber gagal tidak menghentikan sumber lain; status per sumber tercatat (ok, sebagian, gagal).
- Waktu "terakhir sukses" di halaman Sumber ditampilkan dalam WIB yang benar.
- Penjelasan AI selalu berlabel hipotesis, dan gagal Gemini jatuh ke penjelasan berbasis aturan dengan label yang jujur.

## Tes

```bash
php artisan test
```

Tes memblokir semua permintaan HTTP keluar dan mematikan kunci Gemini, jadi aman dijalankan tanpa internet.

Arah desain ada di [DESIGN.md](DESIGN.md).

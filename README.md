# NusaPulse

NusaPulse adalah aplikasi pemantau harga pangan harian Indonesia. Aplikasi ini
menarik data harga eceran dari PIHPS Bank Indonesia, menyimpan data cuaca dari
tiga sumber, mendeteksi lonjakan harga, lalu menjelaskan kemungkinan
penyebabnya sebagai **hipotesis**—bukan kesimpulan.

Proyek ini merupakan migrasi dari versi Python (FastAPI + DuckDB + React) ke
**Laravel 13 + Inertia React**.

## Fitur Utama

- **Dasbor**: ringkasan harga, grafik per komoditas dan wilayah, cuaca, serta
  anomali terbaru.
- **Harga**: tabel harga dengan filter dan ekspor CSV sesuai filter.
- **Bandingkan**: peringkat antarwilayah, selisih harga tertinggi/terendah, dan
  riwayat bulanan WFP lima tahun.
- **Anomali**: daftar lonjakan harga beserta detail dan penjelasan yang
  dilabeli sebagai hipotesis.
- **Tanya Data**: pertanyaan bahasa natural yang diterjemahkan menjadi kueri
  aman; memakai Gemini bila tersedia, atau parser lokal tanpa kunci AI.
- **Pantauan**: watchlist dengan ambang persentase; notifikasi di aplikasi dan
  email saat ambang terlampaui.
- **Sumber**: status kesehatan setiap sumber data, jumlah baris, dan waktu
  sukses terakhir.
- **Token API**: token Sanctum baca saja dengan batas 60 permintaan per menit.
- **Admin**: riwayat pipeline dan tarik manual, karantina data, alias wilayah,
  serta master komoditas dan wilayah.
- **Autentikasi**: login, reset kata sandi, verifikasi email, 2FA, passkey, dan
  pembatasan akses rute admin.

## Arsitektur dan Stack

| Lapisan         | Teknologi                                                            |
| --------------- | -------------------------------------------------------------------- |
| Backend         | PHP 8.4.1+, Laravel 13                                               |
| Frontend        | Inertia v3, React, TypeScript, Tailwind CSS v4, shadcn/ui, Recharts  |
| Autentikasi     | Laravel Fortify, Laravel Sanctum                                     |
| Database        | SQLite (default) atau MySQL                                          |
| Antrean & cache | Driver `database` untuk queue, cache, dan session                    |
| Pengujian & QA  | Pest, PHPStan (level 7), Laravel Pint, Vite Plus (`vp check`), `tsc` |

## Kebutuhan Sistem

- **PHP 8.4.1 atau lebih baru** beserta ekstensi standar Laravel. PHP bawaan
  XAMPP 8.2 tidak cukup; di Windows gunakan Laravel Herd.
- **Composer 2**
- **Node.js 20+** dan npm
- SQLite (default) atau MySQL
- Kunci Gemini bersifat opsional. Tanpa kunci, penjelasan dan Tanya Data
  memakai fallback berbasis aturan.

## Instalasi Lokal

```bash
composer install
cp .env.example .env
php artisan key:generate
npm install
php artisan migrate --seed
npm run build
```

Jalankan server pengembangan:

```bash
php artisan dev
```

Buka terminal terpisah untuk antrean dan scheduler:

```bash
php artisan queue:work
php artisan schedule:work
```

### Mengisi Data

Pilih salah satu atau beberapa perintah berikut:

```bash
php artisan nusapulse:ingest --days=30          # tarik data asli (butuh internet)
php artisan nusapulse:demo --days=90             # data contoh tanpa internet
php artisan nusapulse:import-wfp                 # riwayat bulanan WFP (opsional)
```

Opsi tambahan perintah ingest:

```bash
php artisan nusapulse:ingest --source=BI_PIHPS --source=BMKG
php artisan nusapulse:ingest --days=30
php artisan nusapulse:ingest --no-ai
php artisan nusapulse:import-wfp --file=path/ke/wfp.csv
```

Scheduler menjalankan penarikan data harian pada **06:30 WIB** dan import WFP
pada **tanggal 20 pukul 07:00 WIB**.

### Akun Pengembangan

Seeder lokal membuat akun berikut:

| Peran    | Email                     | Kata sandi |
| -------- | ------------------------- | ---------- |
| Admin    | `admin@nusapulse.test`    | `password` |
| Pengguna | `pengguna@nusapulse.test` | `password` |

Ganti kredensial admin lewat `NUSAPULSE_ADMIN_EMAIL` dan
`NUSAPULSE_ADMIN_PASSWORD` di `.env` sebelum menjalankan `migrate --seed`.
Akun pengguna contoh hanya dibuat pada environment `local` dan `testing`.

## Konfigurasi Environment

| Variabel                                            | Keterangan                                                                 |
| --------------------------------------------------- | -------------------------------------------------------------------------- |
| `APP_ENV`, `APP_DEBUG`, `APP_URL`                   | Wajib diatur benar untuk produksi; `APP_URL` memengaruhi passkey dan URL.  |
| `DB_CONNECTION`, `DB_DATABASE`, `DB_*`              | SQLite default, atau MySQL dengan host, database, username, dan password.  |
| `SESSION_DRIVER`, `CACHE_STORE`, `QUEUE_CONNECTION` | Default `database`; membutuhkan database yang sudah dimigrasi.             |
| `MAIL_MAILER`, `MAIL_*`                             | Default `log`; atur SMTP agar verifikasi, reset sandi, dan alert terkirim. |
| `GEMINI_API_KEY`, `GEMINI_MODEL`                    | Opsional untuk penjelasan anomali dan parser Tanya Data.                   |
| `NUSAPULSE_MAX_AI_CALLS`                            | Batas panggilan Gemini per putaran pipeline (default `10`).                |
| `NUSAPULSE_HISTORY_DAYS`                            | Panjang riwayat default ingest (default `90`).                             |
| `NUSAPULSE_ADMIN_EMAIL`, `NUSAPULSE_ADMIN_PASSWORD` | Kredensial admin yang dibuat oleh seeder.                                  |
| `NUSAPULSE_WFP_CSV`                                 | Override URL CSV WFP/HDX bila diperlukan.                                  |

## Sumber Data

| Sumber                          | Isi                                              | Kunci                       |
| ------------------------------- | ------------------------------------------------ | --------------------------- |
| PIHPS Bank Indonesia (bi.go.id) | Harga eceran harian per kota dan kabupaten       | Tidak                       |
| Mirror PIHPS                    | Cadangan bila BI kosong atau gagal               | Tidak                       |
| WFP via HDX                     | Harga pangan bulanan Indonesia, riwayat panjang  | Tidak                       |
| Open-Meteo                      | Cuaca harian                                     | Tidak                       |
| NASA POWER                      | Curah hujan dan suhu (tertinggal sekitar 3 hari) | Tidak                       |
| BMKG                            | Prakiraan cuaca                                  | Tidak                       |
| Google News RSS                 | Berita terkait untuk konteks penjelasan          | Tidak                       |
| Gemini                          | Penjelasan anomali dan parser Tanya Data         | `GEMINI_API_KEY` (opsional) |

Panel Harga Bapanas dan SP2KP Kemendag tidak dipasang karena membutuhkan kunci
atau akses resmi yang tidak tersedia publik. Data resmi BI diutamakan di atas
mirror, dan data contoh (`SEED`) diabaikan setelah data asli tersedia.

### Validasi dan Karantina

Baris yang gagal validasi—misalnya wilayah tidak dikenal, harga di luar rentang,
satuan tidak cocok, atau tanggal rusak—masuk karantina dan tidak menyentuh data
utama. Admin dapat:

- **Proses ulang**: memvalidasi ulang baris dengan master data terbaru. Jika
  lolos, metrik dan penjelasan dibangun ulang; jika masih gagal, aturan yang
  dilanggar ditampilkan.
- **Tolak**: menandai baris sebagai ditolak beserta catatan.

## API

Buat token di menu **Token API**. Token hanya memiliki kemampuan `read` dan
dibatasi 60 permintaan per menit.

```bash
curl -H "Authorization: Bearer TOKEN_ANDA" \
     -H "Accept: application/json" \
     "http://localhost:8000/api/v1/prices?commodity=1&region=2&from=2026-12-01&to=2026-12-17"
```

| Endpoint                  | Isi                                                                               |
| ------------------------- | --------------------------------------------------------------------------------- |
| `GET /api/v1/prices`      | Metrik harga. Filter: `commodity`, `region` (id), `from`, `to` (Y-m-d), `anomaly` |
| `GET /api/v1/anomalies`   | Hanya baris anomali beserta penjelasannya (`is_hypothesis: true`)                 |
| `GET /api/v1/commodities` | Daftar komoditas                                                                  |
| `GET /api/v1/regions`     | Daftar wilayah                                                                    |

Tanpa token menghasilkan `401`; token tanpa kemampuan `read` menghasilkan
`403`.

## Pengujian dan Kualitas Kode

```bash
php artisan test       # test suite Pest
composer lint:check    # cek format PHP (Pint)
composer types:check   # analisis statis PHP (PHPStan level 7)
npm run check          # format dan lint frontend/docs
npm run types:check    # pengecekan tipe TypeScript
composer ci:check      # seluruh pemeriksaan CI
```

Test suite memblokir semua permintaan HTTP keluar, mematikan kunci Gemini, dan
memakai SQLite in-memory sehingga aman dijalankan tanpa internet.

## Catatan Produksi

- Jalankan dengan `APP_ENV=production`, `APP_DEBUG=false`, HTTPS aktif, dan
  `APP_URL` sesuai domain final. Passkey bergantung pada `APP_URL` yang stabil.
- Ganti kredensial admin default dan jangan gunakan akun demo di produksi.
- Pastikan **queue worker** berjalan terus-menerus (`php artisan queue:work`)
  dan **scheduler** dipicu tiap menit lewat cron (`php artisan schedule:run`).
- Siapkan SMTP produksi bila membutuhkan verifikasi email, reset sandi, atau
  notifikasi watchlist. Default `MAIL_MAILER=log` hanya menulis ke log.
- Backup database dan `.env` secara berkala, serta pastikan direktori `storage`
  dan `bootstrap/cache` dapat ditulis oleh user web server.
- Arah desain dan keputusan UI terdokumentasi di [DESIGN.md](DESIGN.md).

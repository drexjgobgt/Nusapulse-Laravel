# Keranjang Pangan dan Sinyal Dini Wilayah — Desain

Tanggal: 2026-12-20
Status: menunggu persetujuan

## Maksud dan alasan

NusaPulse sudah menyimpan harga harian per komoditas × wilayah, anomali, cuaca, dan riwayat bulanan WFP. Pengguna memilih dua fitur baca-saja yang memanfaatkan data itu tanpa tabel, migrasi, job, atau sumber data baru:

1. **Keranjang pangan** (`/keranjang`) — menyusun keranjang bahan pokok, memilih wilayah, lalu melihat total belanja hari ini, perubahan 7 dan 30 hari, bahan penyumbang perubahan, tren 30 hari, dan perbandingan total keranjang yang sama di semua wilayah. Berguna langsung untuk rumah tangga dan pengamat harga.
2. **Sinyal dini wilayah** (`/sinyal-dini`) — peringkat indikatif tekanan pangan tiap wilayah dari tiga komponen transparan: tekanan harga (porsi komoditas naik ≥5% sepekan), anomali 7 hari, dan curah hujan 7 hari. Membantu memutuskan wilayah mana yang perlu dilihat lebih dulu.

## Sasaran

- Dua halaman baru di dalam konsol (auth + verified), memakai komponen dan token desain yang sudah ada.
- Angka bisa ditelusuri: setiap skor dan total menunjukkan input, tanggal, dan rumusnya.
- Tetap benar saat data tidak lengkap: wilayah tanpa data harga, komoditas yang tidak tersedia di suatu wilayah, dan tanggal terakhir yang berbeda per wilayah ditangani tanpa mengarang angka nol.
- Responsif di 390, 768, dan 1440 px, terang dan gelap; tanpa dependensi baru.

## Bukan sasaran

- Prediksi atau forecast harga; tidak ada klaim "akan naik".
- Menyimpan keranjang per pengguna, berbagi tautan publik, atau ekspor PDF/CSV keranjang.
- Mengubah pipeline ingest, sumber data, atau jadwal. Satu-satunya sentuhan ke kode pipeline adalah memindahkan perhitungan curah hujan harian ke helper bersama.
- Mengubah landing page atau README.
- Kanal notifikasi baru atau perubahan watchlist.

## Anti-sasaran

- Skor komposit yang tidak menjelaskan asal-usulnya, atau angka 0 yang sebenarnya berarti "data tidak ada".
- Keranjang yang diam-diam membuang bahan tanpa memberi tahu pengguna.
- Warna merah/kuning di luar status dan anomali (mengikuti `DESIGN.md`).

## Fakta data yang mengikat

- 21 komoditas, 9 wilayah; `price_metrics` berisi 64 tanggal dari 2026-09-21 s.d. 2026-12-17. Semua komoditas memakai satuan `kg`.
- Tanggal terakhir global (2026-12-17) tidak lengkap per wilayah: Kota Medan 20 baris, Kota Bandung/Semarang/Surabaya/Makassar 21, Kab. Jember/Denpasar 18, Kota Samarinda 0 (terakhir 2026-12-16), **Kab. Deli Serdang tidak punya baris `price_metrics` sama sekali**.
- Karena itu jangan memakai satu tanggal global untuk semua wilayah/komoditas:
    - Keranjang: ambil observasi terakhir per komoditas × wilayah dengan `observed_on <= latest` global.
    - Sinyal: pakai tanggal terakhir masing-masing wilayah yang punya `price_metrics`; wilayah tanpa data berstatus `nodata`.
- `price_metrics.rainfall_7d` kosong pada baris tanggal terakhir karena data cuaca historis berakhir 2026-12-16. Curah hujan harus dihitung dari `weather_observations` dengan aturan yang sama seperti `MetricsBuilder::dailyRain()`: abaikan `kind = FORECAST`, bila ada sumber live abaikan `SEED`, prioritas `OPEN_METEO > NASA_POWER > SEED`.
- `Lookups::commodities()` belum mengembalikan `unit`; perlu ditambah `unit` (aditif, aman untuk pemakai lain) agar formulir keranjang bisa menampilkan satuan.
- Rute diregenerasi Wayfinder saat build; helper baru akan muncul di `@/routes`.

## Pendekatan yang dipertimbangkan

### Keranjang pangan

- **A. Hitung di browser dari seluruh metrik.** Ditolak: payload besar dan logika mereplikasi agregasi server.
- **B. Hitung di server per permintaan GET, parameter di URL (`region`, `qty[id]`).** Dipilih: URL bisa di-bookmark/dibagikan, validasi dan agregasi satu tempat, tanpa state server.
- **C. Simpan keranjang di database.** Ditolak: tidak diminta, menambah migrasi dan kepemilikan data.

### Sinyal dini

- **A. Simpan skor komposit di pipeline.** Ditolak: butuh kolom/migrasi dan job untuk fitur yang cukup dihitung saat dibaca.
- **B. Hitung saat halaman dibuka dari metrik dan cuaca terbaru, tampilkan komponen, bobot, dan ambang.** Dipilih: transparan, selalu mengikuti data terbaru.
- **C. Hanya badge jumlah anomali per wilayah.** Ditolak: kurang informatif dan tidak memanfaatkan data cuaca/tekanan harga.

## Desain 1 — Keranjang pangan

### Rute dan controller

- `GET /keranjang`, nama rute `basket`, di grup `auth, verified`, `BasketController` invokable → Inertia page `keranjang`.
- Query: `region` (nullable, integer, exists:regions,id) dan `qty` (opsional; peta `commodity_id => angka`). Validasi nilai `qty`: numerik, min 0, maks 99; kunci yang bukan id komoditas diabaikan. `region` tidak valid memakai validasi standar (redirect back dengan error).
- Bila query tidak punya kunci `qty` sama sekali (`$request->query->has('qty') === false`), pakai preset keluarga. Bila `qty` ada tetapi kosong/semua nol, keranjang kosong (jangan jatuh kembali ke preset).
- Wilayah default: Kota Bandung bila ada, lalu wilayah pertama yang punya data, lalu wilayah pertama.
- Preset keluarga (dicari berdasarkan nama komoditas, lewati bila tidak ada):
    - Beras Kualitas Medium I — 10
    - Daging Ayam Ras Segar — 1
    - Telur Ayam Ras Segar — 1
    - Bawang Merah Ukuran Sedang — 0.5
    - Bawang Putih Ukuran Sedang — 0.25
    - Cabai Rawit Merah — 0.25
    - Minyak Goreng Kemasan Bermerk 1 — 2
    - Gula Pasir Kualitas Premium — 1

### Perhitungan (`App\Services\Basket\BasketBuilder`)

- `latest` = `Lookups::latestDate()`; toleransi baseline = `config('nusapulse.wow_tolerance_days')` (3 hari).
- Per bahan dengan qty > 0 di wilayah terpilih:
    - `price`: metrik terbaru wilayah × komoditas dengan `observed_on <= latest`; bila tidak ada, komoditas masuk daftar `unavailable` (bukan dihitung Rp 0), tanggalnya `price_date`.
    - `price7`: metrik terbaru dengan tanggal di `[price_date - 7 - tol, price_date - 7]`; `price30`: di `[price_date - 30 - tol, price_date - 30]`. Bila tidak ada → `null` dan persentase `null`.
    - `contribution7 = qty × (price - price7)` (rupiah, bila `price7` ada).
- Total:
    - `now` = Σ `qty × price` untuk semua bahan tersedia.
    - Perbandingan 7 hari dan 30 hari hanya atas bahan yang punya baseline (`matched_items`): `now_matched`, `before`, `change`, `pct`, jumlah bahan. Jadi persentase tidak terdistorsi bahan tanpa baseline.
- `series`: 30 titik harian berakhir di `latest`; tiap tanggal memakai harga terakhir yang diketahui per bahan di wilayah itu (carry forward), dijumlahkan dengan qty. Titik hanya berisi total bila **semua** bahan tersedia sudah punya harga pada atau sebelum tanggal itu; sebelum itu `total: null` (garis mulai saat lengkap, tidak menggambar total sebagian). Memerlukan query jendela ±45–60 hari ke belakang agar harga awal tersedia.
- `regions`: untuk setiap wilayah, total keranjang yang sama memakai observasi terakhir per bahan (`<= latest`), ditambah `items_available` dan `items_total` (jumlah bahan keranjang dengan qty > 0). Wilayah yang punya semua bahan (`items_available === items_total`, `complete: true`) diperingkat naik berdasarkan total dan hanya mereka yang boleh diberi label "Termurah". Wilayah yang hanya punya sebagian bahan (`complete: false`, total tetap dihitung dari yang tersedia sebagai subtotal) dikelompokkan terpisah "Data belum lengkap (x/y bahan)" dan tidak ikut diperingkat. Wilayah tanpa satu pun harga → `total: null` ("Belum ada data"). Bila tidak ada wilayah yang lengkap, tidak ada label "Termurah".
- Semua rupiah dibulatkan ke bilangan bulat; persentase 1 desimal.
- Props Inertia: `filters: { region, qty }`, `regions`, `commodities` (dengan `unit`), `preset` (peta qty), `basket: { as_of, items[], unavailable[], totals, series[], regions[] }`.

### Halaman (`resources/js/pages/keranjang.tsx`)

- `PageHeader` "Keranjang pangan" + penjelasan singkat.
- Grid utama dua kolom di desktop (`hasil` kiri, `atur keranjang` kanan); di mobile hasil dulu, lalu editor.
- **Panel ringkasan** (kiri atas): total `now` besar (tabular-nums), tanggal acuan, `Delta` + selisih rupiah untuk 7 dan 30 hari beserta jumlah bahan yang dibandingkan; grafik garis Recharts 30 hari (line tinta, tooltip memakai pola `useChartColors` yang ada, tanpa gradien); catatan "Harga eceran PIHPS; perkiraan, bukan pengeluaran aktual." Bila ada bahan `unavailable`, tampilkan baris peringatan yang menyebut namanya.
- **Panel rincian bahan**: daftar/table responsif — nama, qty × satuan, harga sekarang, perubahan 7 hari (`Delta`), perubahan 30 hari, kontribusi rupiah 7 hari. Di mobile menjadi baris bertumpuk tanpa scroll horizontal.
- **Panel penyumbang perubahan**: 3–5 bahan dengan kontribusi absolut terbesar sepekan (naik/turun), dengan nominal rupiah dan porsi terhadap total perubahan absolut; tautan nama bahan ke halaman `bandingkan` untuk komoditas itu.
- **Panel atur keranjang** (kanan): select wilayah (`NativeSelect`), daftar bahan terpilih dengan input qty (`Input` number, step 0.25, min 0, maks 99, `inputMode="decimal"`), tombol hapus ber-`aria-label`; select "Tambah bahan" (dikelompokkan per kategori, mengecualikan yang sudah ada) yang menambah item dengan qty 1; tombol "Pakai preset keluarga"; tombol "Hitung keranjang" (Button). State client menyimpan daftar item; submit memanggil `router.get(basket.url(), { region, qty }, { preserveScroll: true })` dengan hanya qty > 0. Bila daftar kosong, tampilkan ajakan menambah bahan/preset tanpa memanggil server. Mengganti wilayah dari panel perbandingan juga memakai qty yang sama.
- **Panel bandingkan wilayah** (lebar penuh di bawah): wilayah lengkap terurut termurah → termahal dengan batang CSS proporsional (tanpa chart baru), penanda "Termurah" (hanya bila ada wilayah lengkap), sorotan wilayah terpilih, tombol baris untuk memilih wilayah. Di bawahnya kelompok "Data belum lengkap" berisi wilayah parsial dengan keterangan `x/y bahan` dan subtotalnya (tanpa batang pembanding dan tanpa label termurah), lalu wilayah tanpa data tertulis "Belum ada data". Mengubah keranjang sehingga suatu wilayah jadi parsial memindahkannya ke kelompok ini secara otomatis.
- Bila wilayah terpilih tidak punya harga untuk bahan mana pun: `EmptyState` "Belum ada data harga di wilayah ini" dengan saran memilih wilayah lain (panel perbandingan tetap menampilkan wilayah lain).
- Aksesibilitas: setiap input punya label, tombol hapus punya `aria-label`, fokus terlihat, target sentuh ≥44 px di mobile.

## Desain 2 — Sinyal dini wilayah

### Rute dan controller

- `GET /sinyal-dini`, nama rute `signals`, di grup `auth, verified`, `SignalController` invokable → Inertia page `signals`.
- Props: `signals[]` (terurut), `summary` (jumlah per status), `latest_price_date`, `weather_through`, `methodology` (bobot, ambang, pita status — dikirim dari builder agar UI dan perhitungan satu sumber).

### Curah hujan bersama

- Pindahkan isi `MetricsBuilder::dailyRain()` menjadi metode statis `WeatherObservation::dailyRainByRegion(): array` (aturan prioritas yang sama persis); `MetricsBuilder` memanggilnya. `SignalBuilder` memakainya untuk menjumlahkan curah hujan 7 hari terakhir per wilayah, berakhir di tanggal terbaru data cuaca historis global (`weather_through`). Hari tanpa data dianggap tidak ada; bila tidak ada satu hari pun dalam jendela, `rain7 = null`.

### Perhitungan (`App\Services\Signals\SignalBuilder`)

Konstanta eksplisit di kelas (dikembalikan lewat `methodology()` untuk ditampilkan):

| Komponen      | Bobot | Input                                                                                 | Skor 0–100                                                   | Ambang skor penuh      |
| ------------- | ----- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ---------------------- |
| Tekanan harga | 50%   | baris `price_metrics` wilayah pada tanggal terakhir wilayah itu; `wow_pct` tidak null | `min(1, (porsi naik ≥5%) / 50%) × 100`; `tracked = 0 → null` | 50% komoditas naik ≥5% |
| Anomali       | 30%   | jumlah `is_anomaly` wilayah dalam 7 hari berakhir di tanggal terakhir wilayah         | `min(1, jumlah / 5) × 100`                                   | 5 anomali              |
| Curah hujan   | 20%   | jumlah `rainfall_mm` 7 hari terakhir (helper bersama)                                 | `min(1, mm / 150) × 100`; `rain7 = null → null`              | 150 mm                 |

- Komponen yang datanya tidak tersedia (`score: null`) tidak dihitung; `score` wilayah adalah rata-rata berbobot dari komponen yang tersedia dengan bobot dinormalkan ke jumlah bobot komponen tersedia. Contoh: bila tekanan harga `null` dan komponen lain tersedia, total = `(0.3 × anomali + 0.2 × hujan) / 0.5`. Dengan begitu data yang tidak ada tidak pernah dihitung sebagai nol (tenang) atau sebagai bahaya.
- `score` akhir dibulatkan ke bilangan bulat 0–100.
- Status: `waspada` bila skor ≥ 60, `perhatian` bila ≥ 30, `normal` bila < 30. Wilayah tanpa `price_metrics` → `score: null`, `status: 'nodata'`, tanpa peringkat. Wilayah yang punya baris harga tetapi tidak ada komponen terhitung juga `nodata`.
- `drivers`: 3 komoditas teratas di wilayah pada tanggal terakhir wilayah berdasarkan `wow_pct` menurun (abaikan null), masing-masing `{metric_id, commodity_id, commodity, wow, anomaly}`.
- Urutan: wilayah berdata menurut skor menurun, lalu porsi naik menurun, lalu nama; wilayah `nodata` di akhir. `rank` 1..n hanya untuk wilayah berdata.
- Tanggal per wilayah disimpan (`price_date`) dan ditampilkan di kartu, karena bisa berbeda (mis. Samarinda 16 Des, wilayah lain 17 Des).
- Semua agregasi memakai query terbatas (satu query tanggal terakhir per wilayah, satu query baris terbaru per wilayah dalam 7 hari, satu query cuaca) — hindari N+1.

### Halaman (`resources/js/pages/signals.tsx`)

- `PageHeader` "Sinyal dini wilayah" + penjelasan: indikator indikatif dari tekanan harga, anomali, dan curah hujan; bukan prediksi.
- Baris ringkasan: jumlah wilayah `Waspada`, `Perhatian`, `Normal`, `Belum ada data`, plus tanggal data harga dan cuaca terakhir.
- Grid kartu wilayah (`md:grid-cols-2`), sesuai peringkat:
    - Kepala: peringkat + nama wilayah + `StatusPill` (`waspada`/`perhatian`/`normal`/`nodata`).
    - Skor besar (tabular-nums) + batang CSS proporsional berwarna sesuai status; catatan tanggal harga wilayah.
    - Tiga baris komponen: label, nilai nyata (mis. "6 dari 21 naik ≥5%", "6 anomali / 7 hari", "154 mm / 7 hari hingga 16 Des"), bobot, dan batang mini skor komponen. Komponen `null` ditulis "Belum cukup data" tanpa batang dan tanpa dihitung nol.
    - "Pemicu utama": daftar 3 komoditas dengan `Delta` (`wow`) dan tautan: bila anomali → `anomali/{metric}`; selain itu → `harga?commodity=…&region=…`; jumlah anomali → `anomali?region=…`.
    - Kartu `nodata`: pesan "Belum ada data harga untuk wilayah ini" tanpa skor/komponen harga.
- Panel "Cara menghitung" di bawah: tabel/daftar bobot & ambang dari `methodology`, penjelasan bahwa komponen tanpa data dikeluarkan dan bobot dinormalkan, tanggal acuan, dan kalimat "Skor indikatif untuk menentukan prioritas pemeriksaan; bukan prediksi harga atau rekomendasi kebijakan."
- Warna: `Waspada` merah (`up`/`up-soft`), `Perhatian` kuning (token baru `--warning`/`--warning-soft` di `app.css` terang & gelap + `@theme`), `Normal` zaitun (`olive`/`olive-soft`), `nodata` netral. Kontras teks ≥ 4.5:1 di kedua tema.

## Perubahan bersama

- `resources/js/components/status-pill.tsx`: tambah status `waspada`, `perhatian`, `normal`, `nodata` beserta label dan gaya; status pipeline yang ada tidak berubah.
- `resources/css/app.css`: tambah token `--warning` dan `--warning-soft` (terang & gelap) bila belum ada, daftarkan di `@theme`.
- `resources/js/components/app-sidebar.tsx`: tambah dua item di grup "Pantau": "Keranjang pangan" (`ShoppingBasket`, setelah Bandingkan wilayah) dan "Sinyal dini" (`Radar`, sebelum Anomali).
- `app/Support/Lookups.php`: sertakan `unit` pada `commodities()`.
- Rute di `routes/web.php` di dalam grup auth yang ada.

## Pengujian dan verifikasi

- Tambahkan `basket` dan `signals` ke provider halaman di `tests/Feature/NusaPulse/AccessTest.php`.
- `tests/Feature/NusaPulse/KeranjangTest.php`: preset default menghasilkan total sesuai data seed; qty mengubah total dan kontribusi; wilayah tanpa data → `total: null`/empty state; wilayah dengan sebagian bahan → `complete: false`, tidak masuk peringkat/tidak diberi label termurah; seri 30 hari `null` sebelum semua bahan punya harga; `qty` kosong tidak kembali ke preset; validasi region/qty; tamu diarahkan ke login.
- `tests/Feature/NusaPulse/SinyalDiniTest.php`: wilayah dengan banyak kenaikan + anomali + hujan tinggi → `waspada`; wilayah tenang → `normal`; wilayah tanpa metrik → `nodata` tanpa peringkat; wilayah dengan baris harga tanpa `wow_pct` → komponen tekanan harga `null` dan bobot dinormalkan; hujan `null` tidak dihitung nol; bobot/ambang sesuai; hujan memakai prioritas sumber yang benar; tamu diarahkan ke login.
- Jalankan `php artisan test --compact`, `tsc --noEmit`, dan build `vp build` (regenerasi Wayfinder).
- Screenshot 1440/768/390 untuk kedua halaman (terang & gelap), cek tidak ada overflow horizontal, dan uji interaksi: ubah wilayah/kuantitas/tambah-hapus bahan di keranjang, ikuti tautan pemicu di sinyal.

## Yang diserahkan ke builder

- Susunan visual detail dan kelas Tailwind di dalam pola konsol yang ada (Panel, PageHeader, Delta, NativeSelect, Input, Button, EmptyState).
- Cara serialize `qty` kosong/terisi di URL dan perilaku tombol saat daftar bahan kosong.
- Teks tooltip grafik dan salinan mikro yang tetap ringkas dan faktual.
- Memastikan helper query Wayfinder (`prices.index({ query: ... })` atau setara) berfungsi untuk tautan filter; bila tidak, susun URL query biasa.
- Urutan implementasi: Keranjang pangan lebih dulu, lalu Sinyal dini; keduanya harus selesai dengan tes dan build hijau.

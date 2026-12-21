# Keranjang Pangan dan Sinyal Dini Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tambah halaman `Keranjang pangan` (`/keranjang`) dan `Sinyal dini wilayah` (`/sinyal-dini`) di konsol NusaPulse di atas data harga, anomali, dan cuaca yang sudah ada.

**Architecture:** Dua builder baca-saja (`App\Services\Basket\BasketBuilder`, `App\Services\Signals\SignalBuilder`) menghitung props Inertia dari `price_metrics` dan `weather_observations`; satu helper curah hujan bersama dipindahkan ke `WeatherObservation::dailyRainByRegion()`. Dua controller invokable merender halaman React bertipe, memakai komponen konsol yang ada. Tidak ada tabel, migrasi, job, atau dependensi baru.

**Tech Stack:** Laravel 13, Inertia v3, React 19, TypeScript, Tailwind CSS v4, Recharts, Pest, Wayfinder.

**Spec:** `docs/superpowers/specs/2026-12-20-keranjang-pangan-sinyal-dini-design.md`

## Global Constraints

- Tanpa tabel/migrasi/job/dependensi baru; tanpa perubahan pada landing page atau README.
- PHP harus Herd 8.5: `& 'C:\Users\acer\.config\herd-lite\bin\php.exe' artisan ...` (bukan `php` XAMPP 8.2).
- Build: `$env:PATH = 'C:\Users\acer\.config\herd-lite\bin;' + $env:PATH; & .\node_modules\.bin\vp.cmd build` (regenerasi helper Wayfinder).
- Typecheck: `node .\node_modules\typescript\bin\tsc --noEmit`. Jangan panggil `npm`/`npx` (wrapper rusak).
- Semua rute baru di grup `auth, verified`. Tes memakai Pest, `RefreshDatabase`, `seedReference()`.
- Aturan desain dari `DESIGN.md`: kertas hangat/tinta/zaitun; pill hanya untuk status; tanpa gradien, bayangan, glass, atau warna merah/kuning di luar status/anomali; `tabular-nums` untuk angka; responsif 390/768/1440 px, terang & gelap; motion minimal.
- Rupiah dibulatkan ke bilangan bulat; persentase 1 desimal; toleransi baseline = `config('nusapulse.wow_tolerance_days')` (3 hari).
- Keputusan hasil review yang mengikat:
    - Perbandingan wilayah: hanya wilayah dengan `items_available === items_total` yang diperingkat dan boleh "Termurah"; wilayah parsial di kelompok "Data belum lengkap" dengan subtotal; wilayah tanpa harga `total: null`.
    - Seri 30 hari: `total` hanya diisi bila semua bahan aktif punya harga pada/sebelum tanggal itu; sebelumnya `null`.
    - Komponen sinyal yang datanya tidak tersedia (`score: null`) dikeluarkan dan bobot dinormalkan; curah hujan `null` tidak dihitung nol.
    - Curah hujan historis: abaikan `kind = FORECAST`; bila ada sumber live abaikan `SEED`; prioritas `OPEN_METEO > NASA_POWER > SEED`.

## Review Focus

1. Wilayah tanpa baris `price_metrics` (mis. Kab. Deli Serdang) atau tanpa baris pada tanggal global terakhir (Kota Samarinda) tidak boleh tampil sebagai Rp 0, "Normal", atau "Termurah".
2. Bahan yang tidak tersedia di suatu wilayah (mis. Jember tanpa telur, Denpasar/Medan tanpa sebagian beras/cabai) harus muncul di `unavailable` dan membuat wilayah itu parsial — bukan diam-diam dijumlahkan.
3. Komoditas yang riwayatnya mulai di tengah jendela 30 hari: titik awal seri `null`; garis tidak boleh menurun karena total sebagian.
4. Wilayah dengan baris harga tetapi semua `wow_pct` null (atau tanpa data hujan): komponen `null`, bobot dinormalkan, status bukan otomatis `nodata` selama masih ada komponen terhitung.
5. Query manual tidak valid/kosong: `region` tidak ada atau `qty` negatif ditolak validasi; `qty` ada tapi semua nol tidak jatuh kembali ke preset; tamu diarahkan ke login.

## File Structure

- `app/Support/Lookups.php` — tambah `unit` pada `commodities()`.
- `app/Services/Basket/BasketBuilder.php` — preset, item & baseline, total, seri 30 hari, perbandingan wilayah.
- `app/Http/Controllers/BasketController.php` — validasi query, default wilayah/preset, render `keranjang`.
- `app/Models/WeatherObservation.php` — helper statis `dailyRainByRegion()`.
- `app/Services/Pipeline/MetricsBuilder.php` — pakai helper bersama (hapus `dailyRain()`).
- `app/Services/Signals/SignalBuilder.php` — skor, komponen, pemicu, ringkasan, metodologi.
- `app/Http/Controllers/SignalController.php` — render `signals`.
- `routes/web.php` — rute `basket` dan `signals`.
- `resources/js/pages/keranjang.tsx`, `resources/js/pages/signals.tsx` — dua halaman baru.
- `resources/js/components/status-pill.tsx` — status sinyal baru.
- `resources/css/app.css` — token `--warning`/`--warning-soft` dan mapping `@theme`.
- `resources/js/components/app-sidebar.tsx` — item navigasi baru.
- `resources/js/types/nusapulse.ts` — `Option.unit?: string`.
- Tes: `tests/Feature/NusaPulse/KeranjangTest.php`, `SinyalDiniTest.php`, `WeatherHistoryTest.php`, `AccessTest.php`.

---

### Task 1: BasketBuilder — item, ketersediaan, dan total 7/30 hari

**Files:**

- Create: `app/Services/Basket/BasketBuilder.php`
- Modify: `app/Support/Lookups.php` (method `commodities()`)
- Create: `tests/Feature/NusaPulse/KeranjangTest.php`

**Interfaces:**

- Consumes: `Lookups::latestDate()`, `config('nusapulse.wow_tolerance_days')`.
- Produces: `App\Services\Basket\BasketBuilder` dengan `public function presetQuantities(): array` (peta `commodity_id => qty`, hanya nama yang ada) dan `public function build(Region $region, array $quantities): array`.
    - Task 1 mengembalikan kunci: `as_of: ?string`, `items`, `unavailable`, `totals` dengan bentuk:
        - item: `{commodity_id, name, category, unit, qty, price:int, price_date:string, price7:?int, price30:?int, change7_pct:?float, change30_pct:?float, contribution7:?int}`
        - `unavailable`: `{commodity_id, name}`
        - `totals`: `{now:int, week:{now:int, before:int, change:int, pct:?float, items:int}, month:{now:int, before:int, change:int, pct:?float, items:int}}`
    - Preset (dicari lewat nama): Beras Kualitas Medium I 10; Daging Ayam Ras Segar 1; Telur Ayam Ras Segar 1; Bawang Merah Ukuran Sedang 0.5; Bawang Putih Ukuran Sedang 0.25; Cabai Rawit Merah 0.25; Minyak Goreng Kemasan Bermerk 1 2; Gula Pasir Kualitas Premium 1.
    - Ambil semua metrik untuk komoditas aktif dalam satu query (`whereIn commodity_id`, `observed_on <= latest`, urut `observed_on`), kelompokkan `region_id => commodity_id => list<[date, price]>`; baseline dicari di jendela `[target - tol, target]` dengan `target = price_date - 7` atau `price_date - 30`, ambil yang terbaru. `week`/`month` hanya menjumlahkan item yang punya baseline dan melaporkan `items` = jumlah item itu.

- [ ] **Step 1: Tambah `unit` ke `Lookups::commodities()`** lalu perbarui docblock return menjadi `list<array{id: int, name: string, category: string, unit: string}>` dan `get(['id', 'name', 'category', 'unit'])`, map menyertakan `'unit' => $c->unit`.
- [ ] **Step 2: Tulis tes gagal** di `tests/Feature/NusaPulse/KeranjangTest.php` (pakai `seedReference()`; helper lokal membuat `PriceMetric` dengan `source: 'BI_PIHPS'`):

```php
it('computes basket totals and 7/30 day baselines from latest observations', function () {
    seedReference();
    [$bandung, $beras, $telur, $minyak] = [
        Region::where('name', 'Kota Bandung')->first(),
        Commodity::where('name', 'Beras Kualitas Medium I')->first(),
        Commodity::where('name', 'Telur Ayam Ras Segar')->first(),
        Commodity::where('name', 'Cabai Rawit Merah')->first(),
    ];
    $rows = [
        [$beras, '2026-11-17', 13500], [$telur, '2026-11-17', 29000],
        [$beras, '2026-12-10', 14000], [$telur, '2026-12-10', 30000],
        [$beras, '2026-12-17', 15000], [$telur, '2026-12-17', 31000],
        [$minyak, '2026-11-01', 50000], [$minyak, '2026-12-17', 50000],
    ];
    foreach ($rows as [$c, $date, $price]) {
        PriceMetric::create(['region_id' => $bandung->id, 'commodity_id' => $c->id, 'observed_on' => $date, 'price_idr' => $price, 'source' => 'BI_PIHPS']);
    }
    $qty = [$beras->id => 2, $telur->id => 1, $minyak->id => 1, 9999 => 1];
    $b = app(BasketBuilder::class)->build($bandung, $qty);
    $items = collect($b['items'])->keyBy('commodity_id');

    expect($b['as_of'])->toBe('2026-12-17')
        ->and($b['totals']['now'])->toBe(66000)
        ->and($b['totals']['week'])->toMatchArray(['now' => 61000, 'before' => 58000, 'change' => 3000, 'pct' => 5.2, 'items' => 2])
        ->and($b['totals']['month'])->toMatchArray(['now' => 61000, 'before' => 56000, 'change' => 5000, 'pct' => 8.9, 'items' => 2])
        ->and($items[$beras->id])->toMatchArray(['qty' => 2.0, 'price' => 15000, 'price7' => 14000, 'price30' => 13500, 'change7_pct' => 7.1, 'change30_pct' => 11.1, 'contribution7' => 2000])
        ->and($items[$minyak->id]['price7'])->toBeNull()
        ->and($items[$minyak->id]['contribution7'])->toBeNull()
        ->and($b['items'])->toHaveCount(3);
});

it('lists a commodity with no price in the region as unavailable', function () {
    seedReference();
    $bandung = Region::where('name', 'Kota Bandung')->first();
    $cabai = Commodity::where('name', 'Cabai Rawit Merah')->first();
    $b = app(BasketBuilder::class)->build($bandung, [$cabai->id => 1]);
    expect($b['items'])->toBe([])
        ->and($b['unavailable'])->toBe([['commodity_id' => $cabai->id, 'name' => 'Cabai Rawit Merah']])
        ->and($b['totals']['now'])->toBe(0);
});

it('resolves the family preset by commodity name', function () {
    seedReference();
    $preset = app(BasketBuilder::class)->presetQuantities();
    $id = Commodity::where('name', 'Beras Kualitas Medium I')->value('id');
    expect($preset)->toHaveCount(8)
        ->and((float) $preset[$id])->toBe(10.0)
        ->and((float) $preset[Commodity::where('name', 'Cabai Rawit Merah')->value('id')])->toBe(0.25);
});
```

- [ ] **Step 3: Jalankan tes, pastikan gagal** (`Class "App\Services\Basket\BasketBuilder" not found`).
- [ ] **Step 4: Implementasikan `BasketBuilder`** (items, unavailable, totals, presetQuantities) sampai tes di Step 2 hijau. `build()` untuk Task 1 belum mengembalikan `series`/`regions`.
- [ ] **Step 5: Jalankan tes & commit** (`& 'C:\Users\acer\.config\herd-lite\bin\php.exe' artisan test --compact tests/Feature/NusaPulse/KeranjangTest.php`, lalu commit `feat: add basket totals builder`).

---

### Task 2: BasketBuilder — seri tren 30 hari

**Files:**

- Modify: `app/Services/Basket/BasketBuilder.php`
- Modify: `tests/Feature/NusaPulse/KeranjangTest.php`

**Interfaces:**

- `build()` menambah kunci `series: list<array{date: string, total: ?int}>`, 30 tanggal dari `latest - 29` s.d. `latest`. `total` hanya diisi bila setiap item tersedia di wilayah terpilih punya harga pada/sebelum tanggal itu (carry forward harga terakhir); selain itu `null`. Tanpa item aktif → `series: []`.

- [ ] **Step 1: Tambah dua tes gagal** di `KeranjangTest.php`:

```php
it('carries prices forward into a 30 day series when every item is known', function () {
    seedReference();
    $bandung = Region::where('name', 'Kota Bandung')->first();
    $beras = Commodity::where('name', 'Beras Kualitas Medium I')->first();
    $telur = Commodity::where('name', 'Telur Ayam Ras Segar')->first();
    foreach ([[$beras, '2026-11-17', 13500], [$telur, '2026-11-17', 29000], [$beras, '2026-12-17', 15000], [$telur, '2026-12-17', 31000]] as [$c, $d, $p]) {
        PriceMetric::create(['region_id' => $bandung->id, 'commodity_id' => $c->id, 'observed_on' => $d, 'price_idr' => $p, 'source' => 'BI_PIHPS']);
    }
    $series = app(BasketBuilder::class)->build($bandung, [$beras->id => 2, $telur->id => 1])['series'];
    expect($series)->toHaveCount(30)
        ->and($series[0])->toBe(['date' => '2026-11-18', 'total' => 56000])
        ->and($series[29])->toBe(['date' => '2026-12-17', 'total' => 61000]);
});

it('leaves series dates null before every basket item has a price', function () {
    seedReference();
    $bandung = Region::where('name', 'Kota Bandung')->first();
    $beras = Commodity::where('name', 'Beras Kualitas Medium I')->first();
    $telur = Commodity::where('name', 'Telur Ayam Ras Segar')->first();
    foreach ([[$beras, '2026-11-17', 13500], [$telur, '2026-12-16', 30000], [$beras, '2026-12-17', 15000]] as [$c, $d, $p]) {
        PriceMetric::create(['region_id' => $bandung->id, 'commodity_id' => $c->id, 'observed_on' => $d, 'price_idr' => $p, 'source' => 'BI_PIHPS']);
    }
    $series = app(BasketBuilder::class)->build($bandung, [$beras->id => 2, $telur->id => 1])['series'];
    expect($series[0])->toBe(['date' => '2026-11-18', 'total' => null])
        ->and(collect($series)->firstWhere('date', '2026-12-15')['total'])->toBeNull()
        ->and(collect($series)->firstWhere('date', '2026-12-16')['total'])->toBe(57000);
});
```

- [ ] **Step 2: Jalankan, pastikan gagal** karena kunci `series` belum ada.
- [ ] **Step 3: Implementasikan perhitungan seri** di `BasketBuilder` (pakai data metrik yang sudah dimuat; jangan query ulang per tanggal).
- [ ] **Step 4: Jalankan tes & commit** (`feat: add 30 day basket series`).

---

### Task 3: BasketBuilder — perbandingan wilayah lengkap vs parsial

**Files:**

- Modify: `app/Services/Basket/BasketBuilder.php`
- Modify: `tests/Feature/NusaPulse/KeranjangTest.php`

**Interfaces:**

- `build()` menambah kunci `regions: list<array{region_id: int, name: string, total: ?int, items_available: int, items_total: int, complete: bool}>` untuk semua wilayah, urut: lengkap (`complete === true`) menurut `total` naik lalu nama; parsial (`total !== null && ! complete`) menurut `items_available` menurun lalu `total` naik lalu nama; tanpa data (`total === null`) terakhir menurut nama. `items_total` = jumlah komoditas aktif yang ada di master (tidak tergantung wilayah).

- [ ] **Step 1: Tambah tes gagal**:

```php
it('ranks only complete regions and separates partial and missing ones', function () {
    seedReference();
    $beras = Commodity::where('name', 'Beras Kualitas Medium I')->first();
    $telur = Commodity::where('name', 'Telur Ayam Ras Segar')->first();
    $data = [
        'Kota Bandung' => [[$beras, 15000], [$telur, 31000]],
        'Kota Surabaya' => [[$beras, 14000], [$telur, 30000]],
        'Kab. Jember' => [[$beras, 14500]],
    ];
    foreach ($data as $regionName => $prices) {
        $region = Region::where('name', $regionName)->first();
        foreach ($prices as [$commodity, $price]) {
            PriceMetric::create(['region_id' => $region->id, 'commodity_id' => $commodity->id, 'observed_on' => '2026-12-17', 'price_idr' => $price, 'source' => 'BI_PIHPS']);
        }
    }
    $bandung = Region::where('name', 'Kota Bandung')->first();
    $regions = collect(app(BasketBuilder::class)->build($bandung, [$beras->id => 2, $telur->id => 1])['regions'])->keyBy('name');

    expect($regions['Kota Surabaya'])->toMatchArray(['total' => 58000, 'items_available' => 2, 'items_total' => 2, 'complete' => true])
        ->and($regions['Kota Bandung'])->toMatchArray(['total' => 61000, 'complete' => true])
        ->and($regions['Kab. Jember'])->toMatchArray(['total' => 29000, 'items_available' => 1, 'items_total' => 2, 'complete' => false])
        ->and($regions['Kota Medan'])->toMatchArray(['total' => null, 'items_available' => 0, 'complete' => false]);

    $names = array_values(array_filter($regions->keys()->all(), fn ($n) => in_array($n, ['Kota Surabaya', 'Kota Bandung', 'Kab. Jember'])));
    expect($names)->toBe(['Kota Surabaya', 'Kota Bandung', 'Kab. Jember'])
        ->and($regions->keys()->search('Kab. Jember'))->toBeLessThan($regions->keys()->search('Kota Medan'));
});
```

- [ ] **Step 2: Jalankan, pastikan gagal** (kunci `regions` belum ada).
- [ ] **Step 3: Implementasikan `regions`** dari data metrik yang sama.
- [ ] **Step 4: Jalankan semua tes Keranjang & commit** (`feat: add regional basket comparison`).

---

### Task 4: Rute, controller, dan halaman Keranjang pangan

**Files:**

- Create: `app/Http/Controllers/BasketController.php`
- Modify: `routes/web.php`
- Create: `resources/js/pages/keranjang.tsx`
- Modify: `resources/js/components/app-sidebar.tsx`
- Modify: `resources/js/types/nusapulse.ts` (`Option` tambah `unit?: string`)
- Modify: `tests/Feature/NusaPulse/AccessTest.php` (tambah `'basket'` ke provider halaman konsol)
- Modify: `tests/Feature/NusaPulse/KeranjangTest.php`

**Interfaces:**

- Rute `GET /keranjang` nama `basket`, di grup `auth, verified`, `BasketController` invokable.
- Validasi: `region` nullable integer exists:regions,id; `qty` nullable array; `qty.*` numeric min 0 max 99.
- Preset hanya bila `$request->query->has('qty') === false`; bila `qty` ada, pakai kunci yang ada di master dengan nilai > 0 (semua nol/kosong = keranjang kosong).
- Wilayah default: Kota Bandung → wilayah pertama yang punya `metrics` (urut `id`) → wilayah pertama (urut `id`).
- Props `keranjang`: `filters: {region:int, qty:Record<string, number>}`, `regions: Option[]`, `commodities: (Option & {unit:string})[]`, `preset: Record<string, number>`, `basket` (bentuk akhir Task 3).
- Halaman `keranjang.tsx`: gunakan `basket.url()` dari `@/routes` (`import { basket } from '@/routes'`), `router.get(basket.url(), { region, qty }, { preserveScroll: true })`.

- [ ] **Step 1: Tulis tes HTTP gagal** di `KeranjangTest.php`:

```php
it('redirects guests from the basket page', function () {
    $this->get(route('basket'))->assertRedirect(route('login'));
});

it('renders the basket page with the family preset by default', function () {
    seedReference();
    $bandung = Region::where('name', 'Kota Bandung')->first();
    $beras = Commodity::where('name', 'Beras Kualitas Medium I')->first();
    PriceMetric::create(['region_id' => $bandung->id, 'commodity_id' => $beras->id, 'observed_on' => '2026-12-17', 'price_idr' => 15000, 'source' => 'BI_PIHPS']);

    $this->actingAs(User::factory()->create())->get(route('basket'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->component('keranjang')
            ->where('filters.region', $bandung->id)
            ->where('basket.totals.now', 150000));
});

it('treats an explicit empty quantity map as an empty basket, not the preset', function () {
    seedReference();
    $bandung = Region::where('name', 'Kota Bandung')->first();
    $beras = Commodity::where('name', 'Beras Kualitas Medium I')->first();
    PriceMetric::create(['region_id' => $bandung->id, 'commodity_id' => $beras->id, 'observed_on' => '2026-12-17', 'price_idr' => 15000, 'source' => 'BI_PIHPS']);

    $this->actingAs(User::factory()->create())
        ->get(route('basket').'?'.http_build_query(['qty' => [$beras->id => 0]]))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->where('basket.items', [])->where('basket.totals.now', 0));
});

it('handles a region with no price data and validates query input', function () {
    seedReference();
    $user = User::factory()->create();
    $deli = Region::where('name', 'Kab. Deli Serdang')->first();

    $this->actingAs($user)->get(route('basket', ['region' => $deli->id]))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->where('basket.totals.now', 0)
            ->where('basket.regions', fn ($regions) => collect($regions)->firstWhere('region_id', $deli->id)['total'] === null));

    $this->actingAs($user)->get(route('basket', ['region' => 99999]))->assertSessionHasErrors('region');
    $this->actingAs($user)->get(route('basket', ['qty' => [1 => -1]]))->assertSessionHasErrors('qty.1');
});
```

- [ ] **Step 2: Jalankan, pastikan gagal** (rute belum ada).
- [ ] **Step 3: Implementasikan `BasketController` dan rute**; pastikan tes HTTP hijau (halaman `keranjang` boleh masih minimal agar `assertOk`/props lolos).
- [ ] **Step 4: Bangun halaman `keranjang.tsx`** sesuai desain:
    - `PageHeader` "Keranjang pangan" + deskripsi singkat; grid utama desktop dua kolom (kiri hasil, kanan editor), di mobile hasil lalu editor.
    - Panel ringkasan: total `formatRupiah(totals.now)` besar `tabular-nums`, `formatDate(as_of)`, `Delta` + selisih rupiah `week`/`month` beserta jumlah bahan yang dibandingkan, grafik `LineChart` Recharts 30 hari (warna dari `useChartColors`, `CartesianGrid vertical={false}`, garis tinta, tanpa animasi/gradien; `series` dengan `total: null` dibiarkan putus), catatan "Harga eceran PIHPS; perkiraan, bukan pengeluaran aktual."; daftar `unavailable` ditampilkan sebagai peringatan bernama.
    - Panel rincian bahan: tabel desktop (`hidden md:block`) + kartu bertumpuk mobile (`md:hidden`), kolom nama, qty × satuan, harga, `Delta` 7 hari, perubahan 30 hari, kontribusi 7 hari (`formatRupiah`).
    - Panel penyumbang perubahan: 3–5 item dengan `|contribution7|` terbesar (abaikan null/0), nominal rupiah + porsi terhadap total `|contribution7|`; nama bahan `Link` ke `${compare.url()}?commodity=${id}`.
    - Panel atur keranjang: `NativeSelect` wilayah; daftar item dengan `Input` number (`min=0`, `max=99`, `step=0.25`, `inputMode="decimal"`), tombol hapus `aria-label="Hapus {nama}"`; `NativeSelect` "Tambah bahan" (opsi dikelompokkan `<optgroup>` per kategori, tanpa item yang sudah ada, menambah item qty 1); tombol "Pakai preset keluarga"; tombol "Hitung keranjang" (disabled bila tidak ada item dengan qty > 0). State lokal `items`/`regionId` disinkronkan ulang saat prop `filters` berubah; hanya mengirim qty > 0. Bila daftar kosong, tampilkan `EmptyState` "Keranjang masih kosong" dengan tombol preset/tambah tanpa memanggil server. Bila `basket.items` kosong karena wilayah tanpa data (`basket.unavailable` berisi bahan), tampilkan `EmptyState` "Belum ada data harga di wilayah ini".
    - Panel bandingkan wilayah (lebar penuh): wilayah `complete` dengan batang CSS (`width: total/max*100%`), label "Termurah" hanya di item lengkap pertama bila ada, sorotan wilayah terpilih, tombol baris memanggil `router.get` dengan `{ region, qty: qtyAktif }`; kelompok "Data belum lengkap" untuk `total !== null && ! complete` dengan teks `{items_available}/{items_total} bahan` + subtotal; wilayah `total === null` tertulis "Belum ada data"; tanpa batang untuk yang tidak lengkap.
- [ ] **Step 5: Tambah item sidebar** "Keranjang pangan" (`ShoppingBasket`, setelah Bandingkan wilayah) di `app-sidebar.tsx` + tambah `'basket'` ke daftar rute di `AccessTest.php`; tambah `unit?: string` ke `Option` di `types/nusapulse.ts`.
- [ ] **Step 6: Verifikasi & commit**: jalankan `& 'C:\Users\acer\.config\herd-lite\bin\php.exe' artisan wayfinder:generate --with-form`, `node .\node_modules\typescript\bin\tsc --noEmit`, tes Keranjang + Access, `vp build`; commit `feat: add keranjang pangan page`.

---

### Task 5: Helper curah hujan bersama

**Files:**

- Modify: `app/Models/WeatherObservation.php`
- Modify: `app/Services/Pipeline/MetricsBuilder.php`
- Create: `tests/Feature/NusaPulse/WeatherHistoryTest.php`

**Interfaces:**

- `public static function dailyRainByRegion(): array` — `array<int, array<string, float>>` `[region_id][YYYY-MM-DD] => rainfall_mm`. Aturan: `kind != 'FORECAST'`, `rainfall_mm not null`; bila ada baris `OPEN_METEO`/`NASA_POWER` di tabel, `SEED` diabaikan; prioritas `WeatherObservation::HISTORY_PRIORITY` (`OPEN_METEO 2`, `NASA_POWER 1`, `SEED 0`).
- `MetricsBuilder` memakai helper ini; metode privat `dailyRain()` dihapus.

- [ ] **Step 1: Tulis tes gagal** `WeatherHistoryTest.php`:

```php
it('picks daily rain by history source priority and ignores forecasts', function () {
    seedReference();
    $region = Region::first();
    foreach ([['SEED', 'SAMPLE', 5], ['NASA_POWER', 'GRIDDED_ESTIMATE', 7], ['OPEN_METEO', 'MODEL_ESTIMATE', 9], ['BMKG', 'FORECAST', 100]] as [$source, $kind, $mm]) {
        WeatherObservation::create(['region_id' => $region->id, 'observed_on' => '2026-12-16', 'source' => $source, 'kind' => $kind, 'rainfall_mm' => $mm]);
    }
    WeatherObservation::create(['region_id' => $region->id, 'observed_on' => '2026-12-15', 'source' => 'OPEN_METEO', 'kind' => 'MODEL_ESTIMATE', 'rainfall_mm' => 4]);
    WeatherObservation::create(['region_id' => $region->id, 'observed_on' => '2026-12-15', 'source' => 'NASA_POWER', 'kind' => 'GRIDDED_ESTIMATE', 'rainfall_mm' => 1]);

    expect(WeatherObservation::dailyRainByRegion()[$region->id])->toBe(['2026-12-15' => 4.0, '2026-12-16' => 9.0]);
});
```

- [ ] **Step 2: Jalankan, pastikan gagal** (method belum ada).
- [ ] **Step 3: Pindahkan logika `MetricsBuilder::dailyRain()`** ke `WeatherObservation::dailyRainByRegion()` dan panggil dari `MetricsBuilder`; jangan ubah perilakunya.
- [ ] **Step 4: Jalankan `WeatherHistoryTest` + `MetricsBuilderTest` & commit** (`refactor: share daily rainfall history helper`).

---

### Task 6: SignalBuilder — skor wilayah transparan

**Files:**

- Create: `app/Services/Signals/SignalBuilder.php`
- Create: `tests/Feature/NusaPulse/SinyalDiniTest.php`

**Interfaces:**

- `App\Services\Signals\SignalBuilder` dengan `public function build(): array` mengembalikan:
    - `signals`: list terurut `{region_id, region, price_date:?string, score:?int, status:'waspada'|'perhatian'|'normal'|'nodata', rank:?int, components:{price:{score:?int, weight:50, rising:int, tracked:int}, anomaly:{score:int, weight:30, count:int}, rain:{score:?int, weight:20, mm:?float}}, drivers:list<{metric_id:int, commodity_id:int, commodity:string, wow:float, anomaly:bool}>}`.
    - `summary`: `{waspada:int, perhatian:int, normal:int, nodata:int}`.
    - `latest_price_date: ?string`, `weather_through: ?string`.
    - `methodology`: `{weights:{price:50, anomaly:30, rain:20}, rising_threshold_pct:5.0, rising_share_full_pct:50.0, anomaly_full_count:5, rain_full_mm:150.0, waspada_min:60, perhatian_min:30}`.
- Rumus: `price = tracked===0 ? null : round(min(1, (rising/tracked)/0.5)*100)` dengan `rising = wow_pct >= 5`, `tracked = jumlah wow_pct tidak null` pada baris tanggal terakhir wilayah; `anomaly = round(min(1, count_7d/5)*100)`; `rain = mm===null ? null : round(min(1, mm/150)*100)` dengan `mm` = jumlah hujan 7 hari berakhir `weather_through`; `score = round(Σ(available_weight × component_score) / Σ available_weight)` (0–100); status `waspada >= 60`, `perhatian >= 30`, `normal < 30`; tanpa harga atau tanpa komponen tersedia → `score: null`, `status: 'nodata'`, `rank: null`.
- `drivers`: 3 teratas pada baris tanggal terakhir wilayah menurut `wow_pct` menurun (abaikan null).
- Urutan: berdata menurut `score` menurun, porsi `rising/tracked` menurun, nama; `nodata` terakhir. `rank` 1..n untuk berdata.
- Query: satu query `max(observed_on)` per wilayah, satu query metrik sejak `min(price_date) - 6` (ambil `id, region_id, commodity_id, observed_on, wow_pct, is_anomaly`), satu query nama komoditas, satu panggilan `WeatherObservation::dailyRainByRegion()`.

- [ ] **Step 1: Tulis tes gagal** di `SinyalDiniTest.php`:

```php
function signalMetric(int $regionId, int $commodityId, string $date, ?float $wow, bool $anomaly = false, float $price = 10000): void
{
    PriceMetric::create(['region_id' => $regionId, 'commodity_id' => $commodityId, 'observed_on' => $date, 'price_idr' => $price, 'source' => 'BI_PIHPS', 'wow_pct' => $wow, 'is_anomaly' => $anomaly]);
}

it('scores price pressure, anomalies, rainfall and handles missing components', function () {
    seedReference();
    $surabaya = Region::where('name', 'Kota Surabaya')->first();
    $bandung = Region::where('name', 'Kota Bandung')->first();
    $medan = Region::where('name', 'Kota Medan')->first();
    $deli = Region::where('name', 'Kab. Deli Serdang')->first();
    $c1 = Commodity::orderBy('id')->value('id');
    $c2 = Commodity::orderBy('id')->skip(1)->value('id');

    // Surabaya: 2/2 naik >=5%, 5 anomali dalam 7 hari, hujan 154 mm.
    signalMetric($surabaya->id, $c1, '2026-12-17', 10.0, true);
    signalMetric($surabaya->id, $c2, '2026-12-17', 8.0, true);
    foreach (['2026-12-11', '2026-12-12', '2026-12-13'] as $d) signalMetric($surabaya->id, $c1, $d, 1.0, true);

    // Bandung: tenang, hujan 14 mm.
    signalMetric($bandung->id, $c1, '2026-12-17', 0.0);
    signalMetric($bandung->id, $c2, '2026-12-17', 1.0);

    // Medan: wow null (komponen harga null), 1 anomali, hujan 150 mm -> (0.3*20 + 0.2*100)/0.5 = 52.
    signalMetric($medan->id, $c1, '2026-12-17', null, true);
    signalMetric($medan->id, $c2, '2026-12-17', null);

    $rain = function (Region $r, float $mmPerDay) {
        foreach (range(10, 16) as $d) {
            WeatherObservation::create(['region_id' => $r->id, 'observed_on' => "2026-12-$d", 'source' => 'OPEN_METEO', 'kind' => 'MODEL_ESTIMATE', 'rainfall_mm' => $mmPerDay]);
        }
    };
    $rain($surabaya, 22.0); // 154
    $rain($bandung, 2.0);   // 14
    WeatherObservation::create(['region_id' => $medan->id, 'observed_on' => '2026-12-16', 'source' => 'OPEN_METEO', 'kind' => 'MODEL_ESTIMATE', 'rainfall_mm' => 150]);

    $result = app(SignalBuilder::class)->build();
    $byName = collect($result['signals'])->keyBy('region');

    expect($byName['Kota Surabaya']['score'])->toBe(100)
        ->and($byName['Kota Surabaya']['status'])->toBe('waspada')
        ->and($byName['Kota Surabaya']['rank'])->toBe(1)
        ->and($byName['Kota Surabaya']['components']['price']['score'])->toBe(100)
        ->and($byName['Kota Surabaya']['components']['anomaly']['count'])->toBe(5)
        ->and($byName['Kota Surabaya']['components']['rain'])->toMatchArray(['score' => 100, 'mm' => 154.0])
        ->and($byName['Kota Medan']['score'])->toBe(52)
        ->and($byName['Kota Medan']['status'])->toBe('perhatian')
        ->and($byName['Kota Medan']['components']['price']['score'])->toBeNull()
        ->and($byName['Kota Medan']['components']['anomaly']['score'])->toBe(20)
        ->and($byName['Kota Medan']['components']['rain']['score'])->toBe(100)
        ->and($byName['Kota Bandung']['status'])->toBe('normal')
        ->and($byName['Kota Bandung']['components']['rain']['score'])->toBe(9)
        ->and($byName['Kab. Deli Serdang']['status'])->toBe('nodata')
        ->and($byName['Kab. Deli Serdang']['score'])->toBeNull()
        ->and($byName['Kab. Deli Serdang']['rank'])->toBeNull()
        ->and($byName['Kota Surabaya']['drivers'][0])->toMatchArray(['commodity_id' => $c1, 'wow' => 10.0, 'anomaly' => true])
        ->and($result['summary'])->toBe(['waspada' => 1, 'perhatian' => 1, 'normal' => 1, 'nodata' => 6])
        ->and($result['latest_price_date'])->toBe('2026-12-17')
        ->and($result['weather_through'])->toBe('2026-12-16')
        ->and(array_sum($result['methodology']['weights']))->toBe(100);
});

it('uses each region latest price date and excludes missing rainfall', function () {
    seedReference();
    $bandung = Region::where('name', 'Kota Bandung')->first();
    $samarinda = Region::where('name', 'Kota Samarinda')->first();
    $c1 = Commodity::orderBy('id')->value('id');
    $c2 = Commodity::orderBy('id')->skip(1)->value('id');

    signalMetric($bandung->id, $c1, '2026-12-17', 5.0);
    signalMetric($bandung->id, $c2, '2026-12-17', 5.0);
    signalMetric($samarinda->id, $c1, '2026-12-16', 5.0);

    $result = app(SignalBuilder::class)->build();
    $byName = collect($result['signals'])->keyBy('region');

    expect($byName['Kota Samarinda']['price_date'])->toBe('2026-12-16')
        ->and($byName['Kota Samarinda']['components']['price']['score'])->toBe(100)
        ->and($byName['Kota Samarinda']['status'])->toBe('waspada')
        ->and($byName['Kota Bandung']['components']['rain'])->toMatchArray(['score' => null, 'mm' => null])
        ->and($byName['Kota Bandung']['score'])->toBe(63)
        ->and($byName['Kota Bandung']['status'])->toBe('waspada')
        ->and($result['weather_through'])->toBeNull();
});
```

- [ ] **Step 2: Jalankan, pastikan gagal** (kelas belum ada).
- [ ] **Step 3: Implementasikan `SignalBuilder`** dengan rumus di atas; pastikan `rain` null bila tidak ada hari dalam 7 hari berakhir `weather_through`.
- [ ] **Step 4: Jalankan tes & commit** (`feat: add regional early warning signals`).

---

### Task 7: Rute, controller, halaman Sinyal dini, dan status pill

**Files:**

- Create: `app/Http/Controllers/SignalController.php`
- Modify: `routes/web.php`
- Create: `resources/js/pages/signals.tsx`
- Modify: `resources/js/components/status-pill.tsx`
- Modify: `resources/css/app.css`
- Modify: `resources/js/components/app-sidebar.tsx`
- Modify: `tests/Feature/NusaPulse/AccessTest.php` (tambah `'signals'` ke provider)
- Modify: `tests/Feature/NusaPulse/SinyalDiniTest.php`

**Interfaces:**

- Rute `GET /sinyal-dini` nama `signals` di grup `auth, verified`; `SignalController` invokable → Inertia `signals` dengan props hasil `SignalBuilder::build()` (`signals`, `summary`, `latest_price_date`, `weather_through`, `methodology`).
- `StatusPill({ status })`: tambah label `waspada: 'Waspada'`, `perhatian: 'Perhatian'`, `normal: 'Normal'`, `nodata: 'Belum ada data'`; kelas badge/dot:
    - `waspada`: `bg-up-soft text-up` / `bg-up`
    - `perhatian`: `bg-warning-soft text-warning` / `bg-warning`
    - `normal`: `bg-olive-soft text-foreground` / `bg-olive`
    - `nodata`: `border text-muted-foreground` / `bg-muted-foreground`
      Status pipeline yang ada (`ok`, `failed`, `rejected`, dll.) wajib tetap berperilaku sama.
- Token CSS: `@theme` tambah `--color-warning: var(--warning); --color-warning-soft: var(--warning-soft);`; `:root` tambah `--warning: #8a5a12; --warning-soft: #f5ecd8;`; `.dark` tambah `--warning: #e2b866; --warning-soft: #32280f;`.

- [ ] **Step 1: Tambah tes HTTP gagal** di `SinyalDiniTest.php`:

```php
it('redirects guests and renders the signals page for a signed-in user', function () {
    seedReference();
    $this->get(route('signals'))->assertRedirect(route('login'));

    $this->actingAs(User::factory()->create())->get(route('signals'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->component('signals')
            ->has('signals', 9)
            ->where('methodology.weights.price', 50));
});
```

- [ ] **Step 2: Jalankan, pastikan gagal** (rute belum ada).
- [ ] **Step 3: Implementasikan controller + rute + `AccessTest` + sidebar** ("Sinyal dini", ikon `Radar`, sebelum Anomali) + `StatusPill` + token CSS.
- [ ] **Step 4: Bangun halaman `signals.tsx`**:
    - `PageHeader` "Sinyal dini wilayah" + deskripsi "Indikator indikatif dari tekanan harga, anomali, dan curah hujan; bukan prediksi.".
    - Baris ringkasan: `Waspada`, `Perhatian`, `Normal`, `Belum ada data` dari `summary`, plus `formatDate(latest_price_date)` dan `formatDate(weather_through)`.
    - Grid kartu `md:grid-cols-2` sesuai urutan `signals`: peringkat + nama + `StatusPill`; skor besar `tabular-nums` + batang CSS lebar `score%` berwarna `bg-up` / `bg-warning` / `bg-olive` + `formatDate(price_date)`.
    - Tiga baris komponen (tekanan harga: `{rising} dari {tracked} naik ≥5%`; anomali: `{count} anomali / 7 hari`; curah hujan: `{formatNumber(mm)} mm / 7 hari hingga {formatDate(weather_through)}`) dengan bobot dan batang mini; komponen `score === null` ditulis "Belum cukup data" tanpa batang.
    - "Pemicu utama": daftar `drivers` dengan `Delta` compact (`wow`); tautan nama: bila `anomaly` → `anomalies.show(metric_id)`, selain itu `prices.index.url() + '?' + URLSearchParams({ commodity, region })`; jumlah anomali menaut ke `anomalies.index.url() + '?' + URLSearchParams({ region })`.
    - Kartu `nodata`: "Belum ada data harga untuk wilayah ini" tanpa skor/komponen.
    - Panel "Cara menghitung" di bawah: bobot & ambang dari `methodology`, penjelasan komponen tanpa data dikeluarkan dan bobot dinormalkan, plus kalimat persis: "Skor indikatif untuk menentukan prioritas pemeriksaan; bukan prediksi harga atau rekomendasi kebijakan."
- [ ] **Step 5: Verifikasi & commit**: wayfinder generate, `tsc --noEmit`, tes Sinyal + Access, `vp build`; commit `feat: add regional early warning page`.

---

### Task 8: Verifikasi akhir dan perapian

**Files:**

- Modify jika perlu: hasil temuan verifikasi.

- [ ] **Step 1: Jalankan suite penuh**: `& 'C:\Users\acer\.config\herd-lite\bin\php.exe' artisan test --compact` (semua lolos), `node .\node_modules\typescript\bin\tsc --noEmit`, build `vp build`.
- [ ] **Step 2: Screenshot & interaksi** kedua halaman pada 1440/768/390 px terang & gelap memakai skrip CDP sementara (server lokal `http://127.0.0.1:8000`, login `admin@nusapulse.test` / `password`): cek tidak ada overflow horizontal, ganti wilayah/kuantitas/tambah-hapus bahan di keranjang, klik baris perbandingan wilayah, buka halaman sinyal dan ikuti tautan pemicu.
- [ ] **Step 3: Perbaiki temuan**, ulangi tes/build/tsc, commit (`fix: polish basket and signals pages` bila ada perubahan). Pastikan `git status` hanya berisi perubahan yang relevan.

# NusaPulse Design Direction

Diturunkan dari `DESIGN.md` versi Python (D:\NusaPulse) dan disesuaikan dengan versi Laravel. Setiap keputusan punya alasan satu baris.

## Identitas

- Rasa: lembar briefing operasional harga pangan. Tenang, faktual, bisa dipindai cepat.
- Pembaca: analis atau petugas yang butuh tahu "apa yang naik, di mana, dan apakah datanya bisa dipercaya" dalam satu layar.
- Motif identitas: tanda bulat dengan garis denyut (pulse) di dalamnya, dipakai sebagai logo, favicon, dan penanda di landing. Alasan: nama produk adalah "Pulse", dan garis denyut adalah metafora langsung untuk harga yang naik turun.
- Aturan motif: blok tinta solid (hitam di terang, terang di gelap) hanya untuk hal yang paling mendesak di layar. Pill hanya untuk status (ok, gagal, sebagian, belum dicoba), bukan dekorasi.

## Konsol (halaman setelah login)

Dial: ENERGY 2 / RHYTHM 2 / MOTION 1

- Tata letak: navigasi kiri, baris metrik, satu metrik fokus berwarna tinta solid, grafik, lalu tabel. Alasan: urutan baca "ringkasan, tren, rincian" sama dengan cara analis memeriksa harga.
- Satu titik fokus per layar: kartu metrik hitam (anomali terbaru atau antrean karantina). Sisanya kartu bergaris tipis.
- Gerak: hanya hover, fokus, dan transisi dialog. Alasan: data berubah harian, bukan per detik; animasi tidak menambah informasi. Semua gerak berhenti di `prefers-reduced-motion`.

### Palet (token di `resources/css/app.css`)

| Token                | Terang  | Gelap   | Alasan                                                           |
| -------------------- | ------- | ------- | ---------------------------------------------------------------- |
| background           | #f6f7f3 | #11130e | Putih kertas sedikit hangat, terasa seperti lembar cetak         |
| foreground / primary | #232723 | #eef0e8 | Tinta, bukan hitam murni, agar kontras tinggi tanpa kasar        |
| muted-foreground     | #59634f | #aab19e | Teks sekunder yang tetap lolos WCAG AA di atas background        |
| border               | #e3e6dc | #2c3226 | Garis tipis pemisah, bukan bayangan                              |
| olive (aksen)        | #55663f | #b6c98f | Satu aksen hijau zaitun, dekat dengan warna pasar dan hasil bumi |
| olive-soft           | #e8eddc | #283020 | Latar lembut untuk sorotan kecil (baris terpilih, chip aktif)    |

- Merah dan kuning hanya muncul di pill status dan penanda anomali, karena artinya memang "bahaya" dan "peringatan".
- Tema: ada toggle Terang, Gelap, Sistem. Alasan: dipakai di kantor (terang) dan malam hari (gelap); keduanya diverifikasi.

### Tipografi

- Font sistem (`ui-sans-serif, system-ui, ...`) dengan angka tabular (`tabular-nums`) untuk semua harga. Alasan: tidak ada permintaan font eksternal, dan angka tabular membuat kolom harga sejajar saat dibandingkan.
- Tidak ada label huruf kapital dengan tracking lebar.

### Bentuk

- Radius: kartu `rounded-xl`, kontrol bawaan shadcn (`--radius` 0.625rem). Alasan: kartu sedikit lebih bulat dari kontrol agar hierarki wadah dan isi terbaca.
- Tanpa bayangan besar; elevasi hanya untuk dialog dan menu.

## Landing (halaman `/`)

Dial: ENERGY 3 / RHYTHM 2 / MOTION 1

- Editorial gelap: latar #0c0e0a, tinta #f1f2ea, teks lembut #b6bba9, aksen #b6c98f. Alasan: landing adalah sampul laporan, jadi boleh lebih bertenaga dari konsol.
- Foto pasar nyata dengan kredit (Wikimedia Commons, lisensi dicantumkan di bawah foto). Alasan: menunjukkan subjek sebenarnya, bukan ilustrasi generik.
- Angka di landing (jumlah wilayah, komoditas, observasi) dibaca langsung dari database, bukan ditulis tangan.
- Tabel sumber data menyebut setiap sumber dan cakupannya, sehingga klaim bisa dicek.

### Penyimpangan dari DESIGN.md lama

- MOTION 2 menjadi MOTION 1. Alasan: scroll-reveal tidak menambah informasi di halaman yang isinya data; lebih ringan di HP.
- Font Switzer diganti font sistem. Alasan: menghindari permintaan font pihak ketiga dan menyamakan tipografi dengan konsol.

## Yang tidak dipakai

- Gradien, glow, glassmorphism, pola grid latar, ikon sparkle atau robot. Penjelasan AI selalu diberi label "hipotesis", bukan ikon ajaib.
- Testimoni, statistik tanpa sumber, logo "dipercaya oleh".

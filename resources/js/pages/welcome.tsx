import { Head, Link, usePage } from '@inertiajs/react';
import AppLogoIcon from '@/components/app-logo-icon';
import {
    formatDate,
    formatNumber,
    formatPct,
    formatRupiah,
} from '@/lib/format';
import { dashboard, login, register } from '@/routes';
import type { Freshness } from '@/types';

type Props = {
    freshness: Freshness;
    counts: { observations: number; regions: number; commodities: number };
    flagged: {
        commodity: string;
        region: string;
        date: string;
        price: number;
        wow: number;
        source: string;
    }[];
};

// Every source listed here is one the pipeline actually reads (see /sumber after login).
const SOURCES = [
    [
        'PIHPS Bank Indonesia',
        'Harga eceran harian per kota dan kabupaten',
        'Harian, hari kerja',
    ],
    ['WFP VAM (HDX)', 'Harga pasar bulanan sejak 2007, IDR dan USD', 'Bulanan'],
    ['Open-Meteo', 'Curah hujan, suhu, kelembapan', 'Harian'],
    [
        'NASA POWER',
        'Estimasi cuaca grid, pembanding independen',
        'Harian, tertinggal 3 hari',
    ],
    ['BMKG', 'Prakiraan 3 hari, tidak dipakai sebagai riwayat', 'Harian'],
];

export default function Welcome({ freshness, counts, flagged }: Props) {
    const { auth } = usePage().props;
    const action = auth.user
        ? { href: dashboard(), label: 'Buka ringkasan' }
        : { href: register(), label: 'Buat akun gratis' };

    return (
        <>
            <Head title="Harga pangan Indonesia, dibaca bersama cuaca" />
            <div className="min-h-dvh bg-[#0c0e0a] text-[#f1f2ea] [--logo-trace:#0c0e0a]">
                <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-5 sm:px-6">
                    <Link
                        href="/"
                        className="flex min-h-11 items-center gap-2.5"
                        aria-label="NusaPulse, beranda"
                    >
                        <AppLogoIcon className="size-8 text-[#f1f2ea]" />
                        <span className="text-lg font-semibold tracking-tight">
                            NusaPulse
                        </span>
                    </Link>
                    <nav
                        aria-label="Akun"
                        className="flex items-center gap-2 text-sm"
                    >
                        {auth.user ? (
                            <Link
                                href={dashboard()}
                                className="inline-flex min-h-11 items-center rounded-md bg-[#b6c98f] px-4 font-medium text-[#0c0e0a] hover:bg-[#c7d8a3]"
                            >
                                Buka ringkasan
                            </Link>
                        ) : (
                            <>
                                <Link
                                    href={login()}
                                    className="inline-flex min-h-11 items-center rounded-md px-3 hover:bg-[#1d2117]"
                                >
                                    Masuk
                                </Link>
                                <Link
                                    href={register()}
                                    className="inline-flex min-h-11 items-center rounded-md border border-[#3a4030] px-4 hover:bg-[#1d2117]"
                                >
                                    Daftar
                                </Link>
                            </>
                        )}
                    </nav>
                </header>

                <main>
                    <section className="mx-auto grid max-w-6xl gap-10 px-4 pt-10 pb-16 sm:px-6 lg:grid-cols-[1.2fr_1fr] lg:items-end lg:pt-20">
                        <div>
                            <h1 className="text-4xl leading-[1.05] font-semibold tracking-tight sm:text-6xl">
                                Harga cabai melonjak lagi.
                                <br />
                                <span className="text-[#b6bba9]">
                                    Di kota mana, dan sejak kapan?
                                </span>
                            </h1>
                            <p className="mt-6 max-w-xl text-base leading-relaxed text-[#b6bba9]">
                                NusaPulse menarik harga eceran harian dari PIHPS
                                Bank Indonesia, membacanya bersama curah hujan,
                                lalu menandai lonjakan yang keluar dari pola 30
                                hari terakhir. Setiap angka menyebut sumbernya.
                            </p>
                            <div className="mt-8 flex flex-wrap gap-3">
                                <Link
                                    href={action.href}
                                    className="inline-flex min-h-11 items-center rounded-md bg-[#b6c98f] px-5 font-medium text-[#0c0e0a] hover:bg-[#c7d8a3]"
                                >
                                    {action.label}
                                </Link>
                                <a
                                    href="#sumber"
                                    className="inline-flex min-h-11 items-center rounded-md border border-[#3a4030] px-5 hover:bg-[#1d2117]"
                                >
                                    Lihat sumber data
                                </a>
                            </div>
                        </div>

                        <figure
                            className="rounded-xl border border-[#2a2f22] bg-[#15180f] p-5"
                            aria-labelledby="flagged-title"
                        >
                            <figcaption
                                id="flagged-title"
                                className="flex items-baseline justify-between gap-3 text-sm"
                            >
                                <span className="font-medium">
                                    Lonjakan terbaru
                                </span>
                                <span className="text-[#b6bba9]">
                                    {freshness.latest
                                        ? `data ${formatDate(freshness.latest)}`
                                        : 'belum ada data'}
                                </span>
                            </figcaption>
                            {freshness.sample && (
                                <p className="mt-2 text-xs text-[#b6bba9]">
                                    Saat ini berisi data contoh offline, bukan
                                    harga pasar.
                                </p>
                            )}
                            {flagged.length === 0 ? (
                                <p className="mt-6 text-sm text-[#b6bba9]">
                                    Belum ada harga yang ditandai. Daftar ini
                                    terisi setelah pipeline menarik data.
                                </p>
                            ) : (
                                <ul className="mt-4 divide-y divide-[#2a2f22]">
                                    {flagged.map((f) => (
                                        <li
                                            key={`${f.commodity}-${f.region}-${f.date}`}
                                            className="flex items-center justify-between gap-3 py-3"
                                        >
                                            <span className="min-w-0">
                                                <span className="block truncate text-sm font-medium">
                                                    {f.commodity}
                                                </span>
                                                <span className="block truncate text-xs text-[#b6bba9]">
                                                    {f.region},{' '}
                                                    {formatDate(f.date)}
                                                </span>
                                            </span>
                                            <span className="shrink-0 text-right">
                                                <span className="inline-block rounded-full bg-[#b6c98f] px-2.5 py-0.5 text-xs font-semibold text-[#0c0e0a]">
                                                    {formatPct(f.wow)}
                                                </span>
                                                <span className="mt-1 block text-xs text-[#b6bba9]">
                                                    {formatRupiah(f.price)}
                                                </span>
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                            <p className="mt-3 border-t border-[#2a2f22] pt-3 text-xs text-[#b6bba9]">
                                {formatNumber(counts.observations)} harga harian
                                · {counts.commodities} komoditas ·{' '}
                                {counts.regions} wilayah
                            </p>
                        </figure>
                    </section>

                    <figure className="relative">
                        <img
                            src="/images/pasar-tanjung-anyar-152806.jpg"
                            alt="Pedagang dan pembeli di Pasar Tanjung Anyar, Mojokerto"
                            width={1920}
                            height={1440}
                            fetchPriority="high"
                            className="h-[46vh] min-h-72 w-full object-cover"
                        />
                        <figcaption className="mx-auto max-w-6xl px-4 pt-2 text-xs text-[#b6bba9] sm:px-6">
                            Foto: "Pasar Tanjung Anyar 152806" oleh Abdul Hanif
                            Arromy,{' '}
                            <a
                                href="https://creativecommons.org/licenses/by/4.0"
                                className="underline underline-offset-2"
                            >
                                CC BY 4.0
                            </a>
                            , via{' '}
                            <a
                                href="https://commons.wikimedia.org/wiki/File:Pasar_Tanjung_Anyar_152806.jpg"
                                className="underline underline-offset-2"
                            >
                                Wikimedia Commons
                            </a>
                            .
                        </figcaption>
                    </figure>

                    <section
                        className="mx-auto max-w-6xl px-4 py-20 sm:px-6"
                        aria-labelledby="cara-title"
                    >
                        <h2
                            id="cara-title"
                            className="max-w-2xl text-3xl font-semibold tracking-tight"
                        >
                            Satu angka naik belum tentu anomali.
                        </h2>
                        <div className="mt-10 grid gap-6 md:grid-cols-3">
                            <div className="rounded-xl border border-[#2a2f22] bg-[#15180f] p-6 md:col-span-2">
                                <h3 className="text-lg font-medium">
                                    Dibandingkan dengan dirinya sendiri
                                </h3>
                                <p className="mt-3 text-sm leading-relaxed text-[#b6bba9]">
                                    Harga ditandai bila naik minimal 15%
                                    dibanding sepekan sebelumnya dan skor z-nya
                                    di atas 2,5 terhadap 30 hari sebelumnya.
                                    Akhir pekan dan hari libur tidak menghapus
                                    perbandingan: harga dibandingkan dengan hari
                                    kerja terakhir sebelum t-7.
                                </p>
                            </div>
                            <div className="rounded-xl border border-[#2a2f22] p-6 md:mt-12">
                                <h3 className="text-lg font-medium">
                                    Penjelasan sebagai dugaan
                                </h3>
                                <p className="mt-3 text-sm leading-relaxed text-[#b6bba9]">
                                    Gemini (bila dipasang) membaca curah hujan
                                    dan judul berita, lalu menulis dugaan
                                    penyebab. Bila konteksnya tidak cukup,
                                    jawabannya "belum diketahui".
                                </p>
                            </div>
                            <div className="rounded-xl border border-[#2a2f22] p-6">
                                <h3 className="text-lg font-medium">
                                    Data buruk dikarantina
                                </h3>
                                <p className="mt-3 text-sm leading-relaxed text-[#b6bba9]">
                                    Baris dengan wilayah tak dikenal, satuan
                                    berbeda, atau harga tak wajar disimpan
                                    terpisah untuk ditinjau admin, tidak dibuang
                                    diam-diam.
                                </p>
                            </div>
                            <div className="rounded-xl border border-[#2a2f22] bg-[#15180f] p-6 md:col-span-2">
                                <h3 className="text-lg font-medium">
                                    Alert sesuai batas Anda
                                </h3>
                                <p className="mt-3 text-sm leading-relaxed text-[#b6bba9]">
                                    Pilih komoditas, wilayah, dan batas persen.
                                    Setelah data harian masuk, notifikasi dan
                                    email dikirim sekali per tanggal data. Data
                                    juga bisa diunduh sebagai CSV atau dibaca
                                    lewat API dengan token.
                                </p>
                            </div>
                        </div>
                    </section>

                    <section
                        id="sumber"
                        className="mx-auto max-w-6xl px-4 pb-20 sm:px-6"
                        aria-labelledby="sumber-title"
                    >
                        <h2
                            id="sumber-title"
                            className="text-2xl font-semibold tracking-tight"
                        >
                            Sumber data
                        </h2>
                        <div
                            className="mt-6 overflow-x-auto"
                            tabIndex={0}
                            role="region"
                            aria-label="Tabel sumber data, bisa digeser ke samping"
                        >
                            <table className="w-full min-w-[560px] text-sm">
                                <caption className="sr-only">
                                    Sumber data NusaPulse
                                </caption>
                                <thead>
                                    <tr className="border-b border-[#2a2f22] text-left text-xs text-[#b6bba9]">
                                        <th
                                            scope="col"
                                            className="py-2 pr-4 font-normal"
                                        >
                                            Sumber
                                        </th>
                                        <th
                                            scope="col"
                                            className="py-2 pr-4 font-normal"
                                        >
                                            Isi
                                        </th>
                                        <th
                                            scope="col"
                                            className="py-2 font-normal"
                                        >
                                            Frekuensi
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {SOURCES.map(([name, what, freq]) => (
                                        <tr
                                            key={name}
                                            className="border-b border-[#2a2f22] last:border-0"
                                        >
                                            <td className="py-3 pr-4 font-medium">
                                                {name}
                                            </td>
                                            <td className="py-3 pr-4 text-[#b6bba9]">
                                                {what}
                                            </td>
                                            <td className="py-3 text-[#b6bba9]">
                                                {freq}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <p className="mt-4 text-xs text-[#b6bba9]">
                            Panel Harga Bapanas dan SP2KP Kemendag belum dipakai
                            karena keduanya meminta kunci API.
                        </p>
                    </section>
                </main>

                <footer className="border-t border-[#2a2f22]">
                    <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 text-xs text-[#b6bba9] sm:px-6">
                        <span>
                            NusaPulse. Proyek tugas kuliah, dibangun dengan
                            Laravel 13.
                        </span>
                        <Link
                            href={action.href}
                            className="inline-flex min-h-11 items-center underline underline-offset-4"
                        >
                            {action.label}
                        </Link>
                    </div>
                </footer>
            </div>
        </>
    );
}

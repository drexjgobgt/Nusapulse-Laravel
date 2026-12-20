import { Head, Link, usePage } from '@inertiajs/react';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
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

const EXPLANATION = [
    {
        title: 'Penjelasan sebagai dugaan',
        body: 'Gemini (bila dipasang) membaca curah hujan dan judul berita, lalu menulis dugaan penyebab. Bila konteksnya tidak cukup, jawabannya "belum diketahui".',
    },
    {
        title: 'Data buruk dikarantina',
        body: 'Baris dengan wilayah tak dikenal, satuan berbeda, atau harga tak wajar disimpan terpisah untuk ditinjau admin, tidak dibuang diam-diam.',
    },
    {
        title: 'Alert sesuai batas Anda',
        body: 'Pilih komoditas, wilayah, dan batas persen. Setelah data harian masuk, notifikasi dan email dikirim sekali per tanggal data. Data juga bisa diunduh sebagai CSV atau dibaca lewat API dengan token.',
    },
];

export default function Welcome({ freshness, counts, flagged }: Props) {
    const { auth } = usePage().props;
    const action = auth.user
        ? { href: dashboard(), label: 'Buka ringkasan' }
        : { href: register(), label: 'Buat akun gratis' };

    const stats = [
        {
            value: formatNumber(counts.observations),
            label: 'harga harian tercatat',
        },
        { value: formatNumber(counts.commodities), label: 'komoditas' },
        { value: formatNumber(counts.regions), label: 'wilayah' },
    ];

    return (
        <>
            <Head title="Harga pangan Indonesia, dibaca bersama cuaca" />
            <div className="min-h-dvh bg-[#f4f4ee] text-[#1e221d]">
                <div className="bg-[#0c0e0a] text-[#f1f2ea] [--logo-trace:#0c0e0a]">
                    <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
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
                            className="flex items-center gap-1.5 text-sm sm:gap-2"
                        >
                            {auth.user ? (
                                <Link
                                    href={dashboard()}
                                    className="inline-flex min-h-11 items-center rounded-lg bg-[#b6c98f] px-4 font-medium text-[#0c0e0a] transition-colors hover:bg-[#c7d8a3]"
                                >
                                    Buka ringkasan
                                </Link>
                            ) : (
                                <>
                                    <Link
                                        href={login()}
                                        className="inline-flex min-h-11 items-center rounded-lg px-3 transition-colors hover:bg-[#1d2117]"
                                    >
                                        Masuk
                                    </Link>
                                    <Link
                                        href={register()}
                                        className="inline-flex min-h-11 items-center rounded-lg border border-[#3a4030] px-4 transition-colors hover:bg-[#1d2117]"
                                    >
                                        Daftar
                                    </Link>
                                </>
                            )}
                        </nav>
                    </header>

                    <section className="mx-auto grid max-w-6xl gap-10 px-4 pt-8 pb-14 sm:px-6 lg:grid-cols-[1.15fr_1fr] lg:items-center lg:gap-14 lg:pt-14 lg:pb-20">
                        <div>
                            <h1 className="max-w-xl text-[clamp(2.15rem,4.7vw,3.35rem)] leading-[1.06] font-semibold tracking-[-0.03em]">
                                Harga pangan naik. Di kota mana, sejak kapan?
                            </h1>
                            <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-[#b6bba9] sm:text-base">
                                NusaPulse menarik harga eceran harian dari PIHPS
                                Bank Indonesia, membacanya bersama curah hujan,
                                lalu menandai lonjakan yang keluar dari pola 30
                                hari terakhir. Setiap angka menyebut sumbernya.
                            </p>
                            <div className="mt-7 flex flex-wrap gap-3">
                                <Link
                                    href={action.href}
                                    className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-[#b6c98f] px-5 text-sm font-medium text-[#0c0e0a] transition-colors hover:bg-[#c7d8a3]"
                                >
                                    {action.label}
                                    <ArrowRight
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                </Link>
                                <a
                                    href="#sumber"
                                    className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[#3a4030] px-5 text-sm transition-colors hover:bg-[#1d2117]"
                                >
                                    Lihat sumber data
                                </a>
                            </div>
                            <dl className="mt-9 grid max-w-md grid-cols-3 gap-4 border-t border-[#2a2f22] pt-6">
                                {stats.map((s) => (
                                    <div
                                        key={s.label}
                                        className="flex flex-col-reverse"
                                    >
                                        <dt className="mt-1 text-xs leading-snug text-[#a4aa98]">
                                            {s.label}
                                        </dt>
                                        <dd className="text-2xl leading-none font-semibold tracking-tight tabular-nums">
                                            {s.value}
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                        </div>

                        <figure
                            className="rounded-xl border border-[#2a2f22] bg-[#14180f] p-5 sm:p-6"
                            aria-labelledby="flagged-title"
                        >
                            <figcaption className="flex items-baseline justify-between gap-3">
                                <span
                                    id="flagged-title"
                                    className="text-sm font-medium"
                                >
                                    Lonjakan terbaru
                                </span>
                                <span className="inline-flex items-center gap-2 text-xs text-[#a4aa98]">
                                    <span
                                        aria-hidden="true"
                                        className={`size-1.5 rounded-full ${freshness.sample ? 'bg-[#8a917f]' : 'bg-[#b6c98f]'}`}
                                    />
                                    {freshness.latest
                                        ? `data ${formatDate(freshness.latest)}`
                                        : 'belum ada data'}
                                </span>
                            </figcaption>
                            {freshness.sample && (
                                <p className="mt-2 text-xs leading-relaxed text-[#a4aa98]">
                                    Saat ini berisi data contoh offline, bukan
                                    harga pasar.
                                </p>
                            )}
                            {flagged.length === 0 ? (
                                <p className="mt-6 text-sm leading-relaxed text-[#a4aa98]">
                                    Belum ada harga yang ditandai. Daftar ini
                                    terisi setelah pipeline menarik data.
                                </p>
                            ) : (
                                <ul className="mt-3 divide-y divide-[#2a2f22]">
                                    {flagged.map((f) => (
                                        <li
                                            key={`${f.commodity}-${f.region}-${f.date}`}
                                            className="flex items-center justify-between gap-4 py-3"
                                        >
                                            <span className="min-w-0">
                                                <span className="block truncate text-sm font-medium">
                                                    {f.commodity}
                                                </span>
                                                <span className="mt-0.5 block truncate text-xs text-[#a4aa98]">
                                                    {f.region} ·{' '}
                                                    {formatDate(f.date)}
                                                </span>
                                            </span>
                                            <span className="shrink-0 text-right">
                                                <span className="inline-flex items-center justify-end gap-0.5 text-sm font-semibold text-[#f29179] tabular-nums">
                                                    <ArrowUpRight
                                                        className="size-3.5"
                                                        aria-hidden="true"
                                                    />
                                                    {formatPct(f.wow)}
                                                </span>
                                                <span className="mt-0.5 block text-xs text-[#a4aa98] tabular-nums">
                                                    {formatRupiah(f.price)}
                                                </span>
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                            <p className="mt-2 border-t border-[#2a2f22] pt-3 text-xs leading-relaxed text-[#a4aa98]">
                                Naik minimal 15% sepekan dan di luar pola 30
                                hari.
                            </p>
                        </figure>
                    </section>

                    <figure className="mx-auto max-w-6xl px-4 pb-14 sm:px-6 sm:pb-16">
                        <div className="overflow-hidden rounded-xl border border-[#2a2f22]">
                            <img
                                src="/images/pasar-tanjung-anyar-152806.jpg"
                                alt="Pedagang dan pembeli di Pasar Tanjung Anyar, Mojokerto"
                                width={1920}
                                height={1440}
                                fetchPriority="high"
                                className="aspect-[16/7] w-full object-cover"
                            />
                        </div>
                        <figcaption className="mt-2.5 text-xs leading-relaxed text-[#9aa08f]">
                            Pasar Tanjung Anyar, Mojokerto. Foto: Abdul Hanif
                            Arromy,{' '}
                            <a
                                href="https://creativecommons.org/licenses/by/4.0"
                                className="underline underline-offset-2 hover:text-[#f1f2ea]"
                            >
                                CC BY 4.0
                            </a>
                            , via{' '}
                            <a
                                href="https://commons.wikimedia.org/wiki/File:Pasar_Tanjung_Anyar_152806.jpg"
                                className="underline underline-offset-2 hover:text-[#f1f2ea]"
                            >
                                Wikimedia Commons
                            </a>
                            .
                        </figcaption>
                    </figure>
                </div>

                <section
                    className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20"
                    aria-labelledby="cara-title"
                >
                    <h2
                        id="cara-title"
                        className="max-w-2xl text-[clamp(1.75rem,3.2vw,2.4rem)] leading-tight font-semibold tracking-[-0.025em]"
                    >
                        Satu angka naik belum tentu anomali.
                    </h2>
                    <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-[#58624e]">
                        Empat hal yang membedakan sinyal dari kebisingan harga
                        harian.
                    </p>

                    <div className="mt-8 flex flex-col gap-4">
                        <article className="rounded-xl bg-[#1e221d] p-6 text-[#f3f4ee] sm:p-8">
                            <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr] lg:items-end">
                                <div>
                                    <h3 className="text-xl font-semibold tracking-[-0.015em]">
                                        Dibandingkan dengan dirinya sendiri
                                    </h3>
                                    <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-[#bfc5b4]">
                                        Harga ditandai bila naik minimal 15%
                                        dibanding sepekan sebelumnya dan skor
                                        z-nya di atas 2,5 terhadap 30 hari
                                        sebelumnya. Akhir pekan dan hari libur
                                        tidak menghapus perbandingan: harga
                                        dibandingkan dengan hari kerja terakhir
                                        sebelum t-7.
                                    </p>
                                </div>
                                <dl className="grid grid-cols-3 gap-4 border-t border-white/10 pt-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
                                    <div>
                                        <dt className="text-xs leading-snug text-[#9fa694]">
                                            Kenaikan sepekan
                                        </dt>
                                        <dd className="mt-1.5 text-2xl font-semibold tracking-tight">
                                            ≥15%
                                        </dd>
                                    </div>
                                    <div>
                                        <dt className="text-xs leading-snug text-[#9fa694]">
                                            Skor z
                                        </dt>
                                        <dd className="mt-1.5 text-2xl font-semibold tracking-tight">
                                            &gt;2,5
                                        </dd>
                                    </div>
                                    <div>
                                        <dt className="text-xs leading-snug text-[#9fa694]">
                                            Pembanding
                                        </dt>
                                        <dd className="mt-1.5 text-2xl font-semibold tracking-tight">
                                            30 hari
                                        </dd>
                                    </div>
                                </dl>
                            </div>
                        </article>

                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {EXPLANATION.map((item, index) => (
                                <article
                                    key={item.title}
                                    className={`rounded-xl border border-[#e1e4d7] bg-[#fffefa] p-6 ${
                                        index === EXPLANATION.length - 1
                                            ? 'sm:col-span-2 lg:col-span-1'
                                            : ''
                                    }`}
                                >
                                    <h3 className="text-[17px] leading-snug font-semibold tracking-[-0.01em]">
                                        {item.title}
                                    </h3>
                                    <p className="mt-2.5 text-sm leading-relaxed text-[#58624e]">
                                        {item.body}
                                    </p>
                                </article>
                            ))}
                        </div>
                    </div>
                </section>

                <section
                    id="sumber"
                    className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 sm:pb-20"
                    aria-labelledby="sumber-title"
                >
                    <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3 border-t border-[#e1e4d7] pt-10">
                        <h2
                            id="sumber-title"
                            className="text-[clamp(1.5rem,2.4vw,2rem)] font-semibold tracking-[-0.025em]"
                        >
                            Sumber data
                        </h2>
                        <p className="max-w-md text-sm leading-relaxed text-[#58624e]">
                            Setiap baris di NusaPulse menyebut asalnya, dan
                            setiap percobaan penarikan dicatat.
                        </p>
                    </div>

                    <ul className="mt-6 divide-y divide-[#e1e4d7] border-y border-[#e1e4d7] md:hidden">
                        {SOURCES.map(([name, what, freq]) => (
                            <li key={name} className="py-3.5">
                                <div className="flex items-baseline justify-between gap-3">
                                    <span className="text-sm font-medium">
                                        {name}
                                    </span>
                                    <span className="shrink-0 text-xs text-[#58624e]">
                                        {freq}
                                    </span>
                                </div>
                                <p className="mt-1 text-[13px] leading-relaxed text-[#58624e]">
                                    {what}
                                </p>
                            </li>
                        ))}
                    </ul>

                    <div className="mt-6 hidden md:block">
                        <table className="w-full text-sm">
                            <caption className="sr-only">
                                Sumber data NusaPulse
                            </caption>
                            <thead>
                                <tr className="border-b border-[#d5dac8] text-left text-xs text-[#58624e]">
                                    <th
                                        scope="col"
                                        className="py-2.5 pr-4 font-medium"
                                    >
                                        Sumber
                                    </th>
                                    <th
                                        scope="col"
                                        className="py-2.5 pr-4 font-medium"
                                    >
                                        Isi
                                    </th>
                                    <th
                                        scope="col"
                                        className="py-2.5 font-medium"
                                    >
                                        Frekuensi
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {SOURCES.map(([name, what, freq]) => (
                                    <tr
                                        key={name}
                                        className="border-b border-[#e1e4d7] last:border-0"
                                    >
                                        <td className="py-3.5 pr-4 font-medium whitespace-nowrap">
                                            {name}
                                        </td>
                                        <td className="py-3.5 pr-4 text-[#58624e]">
                                            {what}
                                        </td>
                                        <td className="py-3.5 text-[#58624e]">
                                            {freq}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <p className="mt-4 text-[13px] leading-relaxed text-[#58624e]">
                        Panel Harga Bapanas dan SP2KP Kemendag belum dipakai
                        karena keduanya meminta kunci API.
                    </p>
                </section>

                <footer className="bg-[#0c0e0a] text-[#a4aa98]">
                    <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-xs sm:px-6">
                        <span className="leading-relaxed">
                            NusaPulse · Proyek tugas kuliah, dibangun dengan
                            Laravel 13.
                        </span>
                        <Link
                            href={action.href}
                            className="inline-flex min-h-11 items-center text-[#f1f2ea] underline decoration-[#3a4030] underline-offset-4 transition-colors hover:decoration-[#b6c98f]"
                        >
                            {action.label}
                        </Link>
                    </div>
                </footer>
            </div>
        </>
    );
}

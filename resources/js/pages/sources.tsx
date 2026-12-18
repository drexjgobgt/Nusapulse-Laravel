import { Head } from '@inertiajs/react';
import { FreshnessNotice } from '@/components/freshness-notice';
import { PageHeader } from '@/components/page-header';
import { Panel } from '@/components/panel';
import { StatusPill } from '@/components/status-pill';
import { formatDate, formatDateTime, formatNumber } from '@/lib/format';
import { sources as sourcesRoute } from '@/routes';
import type { Freshness, SourceHealth } from '@/types';

type Source = {
    key: string;
    label: string;
    domain: string;
    stored_rows: number;
    stored_latest: string | null;
    last_run: SourceHealth | null;
    last_success: string | null;
};

// Plain description of each source: what it is, what it is used for, and its limits.
const NOTES: Record<string, { url: string; note: string }> = {
    BI_PIHPS: {
        url: 'https://www.bi.go.id/hargapangan',
        note: 'Harga eceran harian per kota dari Bank Indonesia. Sumber harga utama. Tidak terbit di akhir pekan dan hari libur.',
    },
    PIHPS_MIRROR: {
        url: 'https://harga-pangan.fly.dev',
        note: 'Agregator tidak resmi dari PIHPS. Dipakai hanya bila PIHPS BI tidak mengembalikan data. Cakupan kotanya lebih sedikit.',
    },
    OPEN_METEO: {
        url: 'https://open-meteo.com',
        note: 'Estimasi model cuaca harian (hujan, suhu, kelembapan). Dipakai lebih dulu untuk curah hujan 7 dan 14 hari.',
    },
    NASA_POWER: {
        url: 'https://power.larc.nasa.gov',
        note: 'Estimasi grid harian dari NASA, tertinggal sekitar 3 hari. Pembanding independen untuk Open-Meteo.',
    },
    BMKG: {
        url: 'https://api.bmkg.go.id',
        note: 'Prakiraan 3 hari. Disimpan sebagai prakiraan dan tidak pernah dipakai sebagai riwayat cuaca.',
    },
    WFP: {
        url: 'https://data.humdata.org/dataset/wfp-food-prices-for-indonesia',
        note: 'Harga pasar bulanan sejak 2007 dari World Food Programme, termasuk harga dalam USD. Dipakai untuk tren jangka panjang di halaman Bandingkan.',
    },
};

export default function Sources({
    sources,
    freshness,
    thresholds,
}: {
    sources: Source[];
    freshness: Freshness;
    thresholds: { z: number; wow: number; min_history: number };
}) {
    return (
        <>
            <Head title="Sumber data" />
            <div className="flex flex-col gap-6 p-4 sm:p-6">
                <PageHeader
                    title="Sumber data dan metode"
                    description="Setiap percobaan penarikan dicatat, jadi respons kosong terlihat sebagai kosong, bukan sebagai data lama."
                />
                <FreshnessNotice freshness={freshness} />

                <div className="grid gap-4 lg:grid-cols-2">
                    {sources.map((s) => (
                        <Panel
                            key={s.key}
                            title={s.label}
                            description={`${s.domain === 'harga' ? 'Harga' : 'Cuaca'} · kode ${s.key}`}
                            actions={
                                s.last_run ? (
                                    <StatusPill status={s.last_run.status} />
                                ) : (
                                    <StatusPill status="never" />
                                )
                            }
                        >
                            <p className="text-sm text-muted-foreground">
                                {NOTES[s.key]?.note}
                            </p>
                            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                                <div>
                                    <dt className="text-xs text-muted-foreground">
                                        Baris tersimpan
                                    </dt>
                                    <dd className="font-medium">
                                        {formatNumber(s.stored_rows)}
                                    </dd>
                                </div>
                                <div>
                                    <dt className="text-xs text-muted-foreground">
                                        Data terbaru
                                    </dt>
                                    <dd className="font-medium">
                                        {formatDate(s.stored_latest)}
                                    </dd>
                                </div>
                                <div>
                                    <dt className="text-xs text-muted-foreground">
                                        Percobaan terakhir
                                    </dt>
                                    <dd className="font-medium">
                                        {formatDateTime(
                                            s.last_run?.finished_at,
                                        )}
                                    </dd>
                                </div>
                                <div>
                                    <dt className="text-xs text-muted-foreground">
                                        Terakhir berhasil
                                    </dt>
                                    <dd className="font-medium">
                                        {formatDateTime(s.last_success)}
                                    </dd>
                                </div>
                            </dl>
                            {s.last_run?.error && (
                                <p
                                    role="alert"
                                    className="mt-3 rounded-md border p-2 text-xs"
                                >
                                    {s.last_run.error}
                                </p>
                            )}
                            {NOTES[s.key] && (
                                <a
                                    href={NOTES[s.key].url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="mt-4 inline-block text-sm underline underline-offset-4"
                                >
                                    Situs sumber
                                    <span className="sr-only">
                                        {' '}
                                        {s.label} (tab baru)
                                    </span>
                                </a>
                            )}
                        </Panel>
                    ))}
                </div>

                <Panel title="Cara anomali dihitung">
                    <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed">
                        <li>
                            Untuk setiap wilayah dan komoditas, dipakai satu
                            harga per hari. PIHPS BI didahulukan, lalu mirror,
                            lalu data contoh.
                        </li>
                        <li>
                            Rata-rata dan simpangan baku dihitung dari harga 30
                            hari kalender sebelumnya, minimal{' '}
                            {thresholds.min_history} pengamatan.
                        </li>
                        <li>
                            Perubahan sepekan membandingkan harga hari ini
                            dengan harga terakhir pada atau sebelum t-7 (paling
                            jauh 3 hari lebih awal), supaya akhir pekan dan
                            libur tidak menghapus perbandingan.
                        </li>
                        <li>
                            Harga ditandai anomali bila skor z di atas{' '}
                            {thresholds.z.toLocaleString('id-ID')} dan naik
                            minimal {thresholds.wow}% dalam sepekan.
                        </li>
                        <li>
                            Penjelasan dibuat Gemini bila tersedia, atau aturan
                            bawaan. Keduanya ditulis sebagai dugaan.
                        </li>
                    </ol>
                </Panel>
            </div>
        </>
    );
}

Sources.layout = {
    breadcrumbs: [{ title: 'Sumber data', href: sourcesRoute() }],
};

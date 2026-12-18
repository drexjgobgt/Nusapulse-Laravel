import { Head, Link } from '@inertiajs/react';
import {
    CartesianGrid,
    Line,
    LineChart,
    ReferenceLine,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';
import { categoryLabel, providerLabel } from '@/components/category-label';
import { PageHeader } from '@/components/page-header';
import { Panel } from '@/components/panel';
import { useChartColors } from '@/hooks/use-chart-colors';
import {
    formatDate,
    formatDateTime,
    formatNumber,
    formatPct,
    formatRupiah,
    shortDate,
} from '@/lib/format';
import anomaliesRoute from '@/routes/anomalies';

type Anomaly = {
    id: number;
    date: string;
    commodity: string;
    unit: string;
    region: string;
    province: string;
    price: number;
    mean30: number | null;
    wow: number;
    dod: number | null;
    z: number | null;
    rain14: number | null;
    source: string;
    event: {
        category: string;
        confidence: number;
        summary: string;
        action: string;
        news: { title: string; link: string; published: string }[];
        provider: string;
        updated_at: string | null;
    } | null;
};

export default function AnomalyShow({
    anomaly,
    series,
}: {
    anomaly: Anomaly;
    series: {
        date: string;
        price: number;
        mean30: number | null;
        anomaly: boolean;
    }[];
}) {
    const colors = useChartColors();
    const stats = [
        ['Harga', formatRupiah(anomaly.price), `per ${anomaly.unit}`],
        [
            'Rata-rata 30 hari',
            formatRupiah(anomaly.mean30),
            'sebelum tanggal ini',
        ],
        ['Perubahan sepekan', formatPct(anomaly.wow), 'terhadap harga t-7'],
        [
            'Perubahan harian',
            formatPct(anomaly.dod),
            'terhadap hari kerja sebelumnya',
        ],
        [
            'Skor z',
            anomaly.z === null ? '-' : anomaly.z.toLocaleString('id-ID'),
            'riwayat 30 hari',
        ],
        [
            'Hujan 14 hari',
            anomaly.rain14 === null
                ? '-'
                : `${formatNumber(anomaly.rain14)} mm`,
            'Open-Meteo / NASA POWER',
        ],
    ];

    return (
        <>
            <Head title={`Anomali ${anomaly.commodity}`} />
            <div className="flex flex-col gap-6 p-4 sm:p-6">
                <PageHeader
                    title={`${anomaly.commodity}, ${anomaly.region}`}
                    description={`${anomaly.province}. Tanggal ${formatDate(anomaly.date)}, sumber ${anomaly.source}.`}
                    actions={
                        <Link
                            href={anomaliesRoute.index()}
                            className="text-sm underline underline-offset-4"
                        >
                            Kembali ke daftar
                        </Link>
                    }
                />

                <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
                    {stats.map(([label, value, note]) => (
                        <div
                            key={label}
                            className="rounded-xl border bg-card p-4"
                        >
                            <dt className="text-xs text-muted-foreground">
                                {label}
                            </dt>
                            <dd className="mt-1.5 text-lg font-semibold">
                                {value}
                            </dd>
                            <dd className="text-xs text-muted-foreground">
                                {note}
                            </dd>
                        </div>
                    ))}
                </dl>

                <div className="grid gap-6 xl:grid-cols-[3fr_2fr]">
                    <Panel
                        title="Harga sekitar tanggal anomali"
                        description="45 hari sebelum sampai 14 hari sesudah. Garis tegak menandai tanggal anomali."
                    >
                        <figure>
                            <div className="h-64">
                                <ResponsiveContainer width="100%" height="100%">
                                    <LineChart
                                        data={series}
                                        margin={{
                                            top: 8,
                                            right: 8,
                                            bottom: 0,
                                            left: 4,
                                        }}
                                    >
                                        <CartesianGrid
                                            stroke={colors.grid}
                                            vertical={false}
                                        />
                                        <XAxis
                                            dataKey="date"
                                            tickFormatter={shortDate}
                                            tick={{
                                                fill: colors.text,
                                                fontSize: 11,
                                            }}
                                            stroke={colors.grid}
                                            minTickGap={24}
                                        />
                                        <YAxis
                                            tickFormatter={(v: number) =>
                                                `${Math.round(v / 1000)}rb`
                                            }
                                            tick={{
                                                fill: colors.text,
                                                fontSize: 11,
                                            }}
                                            stroke={colors.grid}
                                            width={44}
                                            domain={['auto', 'auto']}
                                        />
                                        <Tooltip
                                            formatter={(v: number) =>
                                                formatRupiah(v)
                                            }
                                            labelFormatter={(l: string) =>
                                                formatDate(l)
                                            }
                                            contentStyle={{
                                                background: 'var(--popover)',
                                                border: '1px solid var(--border)',
                                                color: 'var(--popover-foreground)',
                                                fontSize: 12,
                                            }}
                                        />
                                        <ReferenceLine
                                            x={anomaly.date}
                                            stroke={colors.alert}
                                            strokeDasharray="3 3"
                                        />
                                        <Line
                                            dataKey="mean30"
                                            name="Rata-rata 30 hari"
                                            stroke={colors.muted}
                                            strokeDasharray="4 4"
                                            dot={false}
                                            isAnimationActive={false}
                                        />
                                        <Line
                                            dataKey="price"
                                            name="Harga"
                                            stroke={colors.ink}
                                            strokeWidth={2}
                                            dot={false}
                                            isAnimationActive={false}
                                        />
                                    </LineChart>
                                </ResponsiveContainer>
                            </div>
                            <figcaption className="sr-only">
                                Riwayat harga {anomaly.commodity} di{' '}
                                {anomaly.region} di sekitar{' '}
                                {formatDate(anomaly.date)}.
                            </figcaption>
                        </figure>
                    </Panel>

                    <Panel
                        title={categoryLabel(anomaly.event?.category)}
                        description="Ini dugaan dari data yang tersedia, bukan sebab yang sudah dipastikan."
                    >
                        {anomaly.event ? (
                            <div className="space-y-4 text-sm">
                                <p className="leading-relaxed">
                                    {anomaly.event.summary}
                                </p>
                                {anomaly.event.action && (
                                    <div className="rounded-lg bg-olive-soft p-3">
                                        <span className="block text-xs font-medium">
                                            Langkah yang disarankan
                                        </span>
                                        <span className="mt-1 block">
                                            {anomaly.event.action}
                                        </span>
                                    </div>
                                )}
                                <p className="text-xs text-muted-foreground">
                                    Penjelas:{' '}
                                    {providerLabel(anomaly.event.provider)}.
                                    Keyakinan{' '}
                                    {Math.round(anomaly.event.confidence * 100)}
                                    %. Diperbarui{' '}
                                    {formatDateTime(anomaly.event.updated_at)}.
                                </p>
                                {anomaly.event.news.length > 0 && (
                                    <div>
                                        <h3 className="text-xs font-medium">
                                            Berita 7 hari sebelumnya
                                        </h3>
                                        <ul className="mt-2 space-y-2">
                                            {anomaly.event.news.map((n) => (
                                                <li key={n.link}>
                                                    <a
                                                        href={n.link}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="underline underline-offset-4"
                                                    >
                                                        {n.title}
                                                        <span className="sr-only">
                                                            {' '}
                                                            (buka di tab baru)
                                                        </span>
                                                    </a>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <p className="text-sm text-muted-foreground">
                                Belum ada penjelasan. Penjelasan dibuat setiap
                                pipeline selesai.
                            </p>
                        )}
                    </Panel>
                </div>
            </div>
        </>
    );
}

AnomalyShow.layout = {
    breadcrumbs: [{ title: 'Anomali', href: anomaliesRoute.index() }],
};

import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import type { ReactNode } from 'react';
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
import { Delta } from '@/components/delta';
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
    const stats: { label: string; value: ReactNode; note: string }[] = [
        {
            label: 'Harga',
            value: formatRupiah(anomaly.price),
            note: `per ${anomaly.unit}`,
        },
        {
            label: 'Perubahan sepekan',
            value: (
                <Delta
                    value={anomaly.wow}
                    className="px-2 py-1 text-[15px] sm:text-base"
                />
            ),
            note: 'terhadap harga t-7',
        },
        {
            label: 'Rata-rata 30 hari',
            value: formatRupiah(anomaly.mean30),
            note: 'sebelum tanggal ini',
        },
        {
            label: 'Perubahan harian',
            value: formatPct(anomaly.dod),
            note: 'terhadap hari kerja sebelumnya',
        },
        {
            label: 'Skor z',
            value:
                anomaly.z === null ? '-' : anomaly.z.toLocaleString('id-ID'),
            note: 'riwayat 30 hari',
        },
        {
            label: 'Hujan 14 hari',
            value:
                anomaly.rain14 === null
                    ? '-'
                    : `${formatNumber(anomaly.rain14)} mm`,
            note: 'Open-Meteo / NASA POWER',
        },
    ];

    return (
        <>
            <Head title={`Anomali ${anomaly.commodity}`} />
            <div className="flex w-full flex-col gap-5 p-4 sm:gap-6 sm:p-6">
                <div>
                    <Link
                        href={anomaliesRoute.index()}
                        className="mb-4 inline-flex min-h-9 items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                        <ArrowLeft className="size-4" aria-hidden="true" />
                        Semua anomali
                    </Link>
                    <PageHeader
                        title={`${anomaly.commodity}, ${anomaly.region}`}
                        description={`${anomaly.province} · ${formatDate(anomaly.date)} · Sumber ${anomaly.source}`}
                    />
                </div>

                <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
                    {stats.map((s) => (
                        <div
                            key={s.label}
                            className="flex min-h-28 flex-col rounded-xl border bg-card p-4"
                        >
                            <dt className="text-xs text-muted-foreground">
                                {s.label}
                            </dt>
                            <dd className="mt-1.5 text-[19px] leading-tight font-semibold tracking-tight">
                                {s.value}
                            </dd>
                            <dd className="mt-auto pt-2 text-xs leading-snug text-muted-foreground">
                                {s.note}
                            </dd>
                        </div>
                    ))}
                </dl>

                <div className="grid gap-5 xl:grid-cols-[3fr_2fr] xl:items-start xl:gap-6">
                    <Panel
                        title="Harga sekitar tanggal anomali"
                        description="45 hari sebelum sampai 14 hari sesudah. Garis tegak menandai tanggal anomali."
                    >
                        <figure>
                            <div className="h-60 w-full sm:h-72">
                                <ResponsiveContainer width="100%" height="100%">
                                    <LineChart
                                        data={series}
                                        margin={{
                                            top: 8,
                                            right: 8,
                                            bottom: 0,
                                            left: 0,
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
                                            tickLine={false}
                                            axisLine={false}
                                            minTickGap={28}
                                        />
                                        <YAxis
                                            tickFormatter={(v: number) =>
                                                `${Math.round(v / 1000)}rb`
                                            }
                                            tick={{
                                                fill: colors.text,
                                                fontSize: 11,
                                            }}
                                            tickLine={false}
                                            axisLine={false}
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
                                                borderRadius: 10,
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
                                            strokeWidth={2.25}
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
                            <div className="flex flex-col gap-4 text-sm">
                                <p className="text-[15px] leading-relaxed">
                                    {anomaly.event.summary}
                                </p>
                                {anomaly.event.action && (
                                    <div className="rounded-lg bg-olive-soft p-3.5">
                                        <span className="block text-xs font-medium text-olive">
                                            Langkah yang disarankan
                                        </span>
                                        <span className="mt-1 block leading-relaxed">
                                            {anomaly.event.action}
                                        </span>
                                    </div>
                                )}
                                {anomaly.event.news.length > 0 && (
                                    <div>
                                        <h3 className="text-xs font-medium text-muted-foreground">
                                            Berita 7 hari sebelumnya
                                        </h3>
                                        <ul className="mt-2 space-y-2">
                                            {anomaly.event.news.map((n) => (
                                                <li key={n.link}>
                                                    <a
                                                        href={n.link}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="group inline-flex items-start gap-1.5 leading-snug hover:underline hover:underline-offset-4"
                                                    >
                                                        <span>{n.title}</span>
                                                        <ExternalLink
                                                            className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
                                                            aria-hidden="true"
                                                        />
                                                        <span className="sr-only">
                                                            (buka di tab baru)
                                                        </span>
                                                    </a>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                                <p className="border-t pt-3 text-xs leading-relaxed text-muted-foreground">
                                    Penjelas:{' '}
                                    {providerLabel(anomaly.event.provider)} ·
                                    Keyakinan{' '}
                                    {Math.round(anomaly.event.confidence * 100)}
                                    % · Diperbarui{' '}
                                    {formatDateTime(anomaly.event.updated_at)}
                                </p>
                            </div>
                        ) : (
                            <p className="text-sm leading-relaxed text-muted-foreground">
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

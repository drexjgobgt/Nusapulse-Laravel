import { Head, Link, router } from '@inertiajs/react';
import {
    Bar,
    CartesianGrid,
    ComposedChart,
    Line,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';
import { EmptyState } from '@/components/empty-state';
import { FreshnessNotice } from '@/components/freshness-notice';
import { NativeSelect } from '@/components/native-select';
import { PageHeader } from '@/components/page-header';
import { Panel } from '@/components/panel';
import { StatusPill } from '@/components/status-pill';
import { useChartColors } from '@/hooks/use-chart-colors';
import {
    formatDate,
    formatDateTime,
    formatNumber,
    formatPct,
    formatRupiah,
    shortDate,
} from '@/lib/format';
import { dashboard, sources as sourcesRoute } from '@/routes';
import admin from '@/routes/admin';
import anomalies from '@/routes/anomalies';
import type { Freshness, Option, SourceHealth } from '@/types';

type Point = {
    date: string;
    price: number;
    mean30: number | null;
    wow: number | null;
    rain7: number | null;
    anomaly: boolean;
    source: string;
};

type Props = {
    filters: { commodity: number; region: number; days: number };
    commodities: Option[];
    regions: Option[];
    freshness: Freshness;
    kpis: {
        anomalies_week: number;
        rising: number;
        series: number;
        quarantine: number | null;
    };
    series: Point[];
    recent: {
        id: number;
        date: string;
        commodity: string;
        region: string;
        price: number;
        wow: number;
        explained: string | null;
    }[];
    sources: SourceHealth[];
};

export default function Dashboard(props: Props) {
    const {
        filters,
        commodities,
        regions,
        freshness,
        kpis,
        series,
        recent,
        sources,
    } = props;
    const colors = useChartColors();
    const commodity = commodities.find((c) => c.id === filters.commodity);
    const region = regions.find((r) => r.id === filters.region);
    const last = series.at(-1);

    const apply = (patch: Partial<Props['filters']>) =>
        router.get(
            dashboard.url(),
            { ...filters, ...patch },
            { preserveScroll: true, preserveState: true },
        );

    return (
        <>
            <Head title="Ringkasan" />
            <div className="flex flex-col gap-6 p-4 sm:p-6">
                <PageHeader
                    title="Ringkasan harga pangan"
                    description={
                        freshness.latest
                            ? `Harga eceran PIHPS sampai ${formatDate(freshness.latest)}, dibaca bersama curah hujan dari Open-Meteo dan NASA POWER.`
                            : 'Harga eceran PIHPS dibaca bersama curah hujan.'
                    }
                />

                <FreshnessNotice freshness={freshness} />

                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    <Link
                        href={anomalies.index()}
                        className="col-span-2 rounded-xl bg-primary p-5 text-primary-foreground hover:opacity-95 lg:col-span-1"
                    >
                        <span className="text-sm opacity-80">
                            Anomali 7 hari terakhir
                        </span>
                        <strong className="mt-2 block text-4xl font-semibold tracking-tight">
                            {formatNumber(kpis.anomalies_week)}
                        </strong>
                        <span className="mt-3 block text-xs opacity-80">
                            Naik ≥15% sepekan dan di luar rentang 30 hari. Lihat
                            daftar
                        </span>
                    </Link>
                    <Kpi
                        label="Seri naik ≥5% sepekan"
                        value={formatNumber(kpis.rising)}
                        note={`dari ${formatNumber(kpis.series)} seri pada tanggal terakhir`}
                    />
                    <Kpi
                        label="Seri harga aktif"
                        value={formatNumber(kpis.series)}
                        note="komoditas × wilayah"
                    />
                    {kpis.quarantine !== null ? (
                        <Link
                            href={admin.quarantine.index()}
                            className="rounded-xl border bg-card p-5 hover:bg-accent"
                        >
                            <KpiBody
                                label="Baris di karantina"
                                value={formatNumber(kpis.quarantine)}
                                note="menunggu ditinjau admin"
                            />
                        </Link>
                    ) : (
                        <Kpi
                            label="Tanggal data terakhir"
                            value={
                                freshness.latest
                                    ? shortDate(freshness.latest)
                                    : '-'
                            }
                            note={
                                freshness.latest
                                    ? formatDate(freshness.latest)
                                    : 'belum ada data'
                            }
                        />
                    )}
                </div>

                <Panel
                    title={`${commodity?.name ?? 'Komoditas'} di ${region?.name ?? 'wilayah'}`}
                    description="Garis tebal: harga harian. Garis putus: rata-rata 30 hari sebelumnya. Batang: curah hujan 7 hari. Titik: anomali."
                    actions={
                        last && (
                            <div className="text-right">
                                <div className="text-xl font-semibold">
                                    {formatRupiah(last.price)}
                                </div>
                                <div className="text-xs text-muted-foreground">
                                    {formatPct(last.wow)} sepekan,{' '}
                                    {formatDate(last.date)}
                                </div>
                            </div>
                        )
                    }
                >
                    <form
                        className="mb-4 grid gap-3 sm:grid-cols-[2fr_2fr_1fr]"
                        onSubmit={(e) => e.preventDefault()}
                        aria-label="Pilih seri grafik"
                    >
                        <label className="grid gap-1.5 text-xs text-muted-foreground">
                            Komoditas
                            <NativeSelect
                                value={filters.commodity}
                                onChange={(e) =>
                                    apply({ commodity: Number(e.target.value) })
                                }
                            >
                                {commodities.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.name}
                                    </option>
                                ))}
                            </NativeSelect>
                        </label>
                        <label className="grid gap-1.5 text-xs text-muted-foreground">
                            Wilayah
                            <NativeSelect
                                value={filters.region}
                                onChange={(e) =>
                                    apply({ region: Number(e.target.value) })
                                }
                            >
                                {regions.map((r) => (
                                    <option key={r.id} value={r.id}>
                                        {r.name}
                                    </option>
                                ))}
                            </NativeSelect>
                        </label>
                        <label className="grid gap-1.5 text-xs text-muted-foreground">
                            Rentang
                            <NativeSelect
                                value={filters.days}
                                onChange={(e) =>
                                    apply({ days: Number(e.target.value) })
                                }
                            >
                                <option value={30}>30 hari</option>
                                <option value={60}>60 hari</option>
                                <option value={90}>90 hari</option>
                            </NativeSelect>
                        </label>
                    </form>

                    {series.length === 0 ? (
                        <EmptyState title="Belum ada harga untuk seri ini">
                            Sumber belum mengirim harga untuk kombinasi
                            komoditas dan wilayah ini.
                        </EmptyState>
                    ) : (
                        <figure>
                            <div className="h-72 w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <ComposedChart
                                        data={series}
                                        margin={{
                                            top: 8,
                                            right: 4,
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
                                            yAxisId="price"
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
                                        <YAxis
                                            yAxisId="rain"
                                            orientation="right"
                                            hide
                                            domain={[0, 'dataMax']}
                                        />
                                        <Tooltip content={<ChartTooltip />} />
                                        <Bar
                                            yAxisId="rain"
                                            dataKey="rain7"
                                            fill={colors.soft}
                                            isAnimationActive={false}
                                        />
                                        <Line
                                            yAxisId="price"
                                            dataKey="mean30"
                                            stroke={colors.muted}
                                            strokeDasharray="4 4"
                                            dot={false}
                                            isAnimationActive={false}
                                        />
                                        <Line
                                            yAxisId="price"
                                            dataKey="price"
                                            stroke={colors.ink}
                                            strokeWidth={2}
                                            isAnimationActive={false}
                                            dot={(p: {
                                                cx?: number;
                                                cy?: number;
                                                payload?: Point;
                                                index?: number;
                                            }) =>
                                                p.payload?.anomaly ? (
                                                    <circle
                                                        key={p.index}
                                                        cx={p.cx}
                                                        cy={p.cy}
                                                        r={5}
                                                        fill={colors.alert}
                                                        stroke={colors.ink}
                                                    />
                                                ) : (
                                                    <g key={p.index} />
                                                )
                                            }
                                        />
                                    </ComposedChart>
                                </ResponsiveContainer>
                            </div>
                            <figcaption className="sr-only">
                                Grafik harga {commodity?.name} di {region?.name}
                                , {series.length} titik data. Harga terakhir{' '}
                                {formatRupiah(last?.price)}.
                            </figcaption>
                        </figure>
                    )}
                </Panel>

                <div className="grid gap-6 xl:grid-cols-[3fr_2fr]">
                    <Panel
                        title="Anomali terbaru"
                        description="Penjelasan adalah dugaan, bukan sebab yang sudah terbukti."
                        actions={
                            <Link
                                href={anomalies.index()}
                                className="text-sm underline underline-offset-4"
                            >
                                Semua anomali
                            </Link>
                        }
                    >
                        {recent.length === 0 ? (
                            <EmptyState title="Tidak ada anomali">
                                Belum ada harga yang melewati batas anomali.
                            </EmptyState>
                        ) : (
                            <ul className="divide-y">
                                {recent.map((r) => (
                                    <li key={r.id}>
                                        <Link
                                            href={anomalies.show(r.id)}
                                            className="flex items-center justify-between gap-3 rounded-md px-2 py-3 hover:bg-accent"
                                        >
                                            <span className="min-w-0">
                                                <span className="block truncate text-sm font-medium">
                                                    {r.commodity}
                                                </span>
                                                <span className="block truncate text-xs text-muted-foreground">
                                                    {r.region},{' '}
                                                    {formatDate(r.date)}
                                                </span>
                                            </span>
                                            <span className="shrink-0 text-right">
                                                <span className="block text-sm font-semibold">
                                                    {formatPct(r.wow)}
                                                </span>
                                                <span className="block text-xs text-muted-foreground">
                                                    {formatRupiah(r.price)}
                                                </span>
                                            </span>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Panel>

                    <Panel
                        title="Kesehatan sumber"
                        description="Percobaan terakhir per sumber."
                        actions={
                            <Link
                                href={sourcesRoute()}
                                className="text-sm underline underline-offset-4"
                            >
                                Detail
                            </Link>
                        }
                    >
                        {sources.length === 0 ? (
                            <EmptyState title="Belum ada riwayat">
                                Pipeline belum pernah dijalankan.
                            </EmptyState>
                        ) : (
                            <ul className="divide-y">
                                {sources.map((s) => (
                                    <li
                                        key={s.source}
                                        className="flex items-center justify-between gap-3 py-3"
                                    >
                                        <span className="min-w-0">
                                            <span className="block text-sm font-medium">
                                                {s.source}
                                            </span>
                                            <span className="block text-xs text-muted-foreground">
                                                {formatNumber(s.rows_valid)}{' '}
                                                baris valid,{' '}
                                                {formatDateTime(s.finished_at)}
                                            </span>
                                        </span>
                                        <StatusPill status={s.status} />
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Panel>
                </div>
            </div>
        </>
    );
}

function Kpi({
    label,
    value,
    note,
}: {
    label: string;
    value: string;
    note: string;
}) {
    return (
        <div className="rounded-xl border bg-card p-5">
            <KpiBody label={label} value={value} note={note} />
        </div>
    );
}

function KpiBody({
    label,
    value,
    note,
}: {
    label: string;
    value: string;
    note: string;
}) {
    return (
        <>
            <span className="text-sm text-muted-foreground">{label}</span>
            <strong className="mt-2 block text-3xl font-semibold tracking-tight">
                {value}
            </strong>
            <span className="mt-3 block text-xs text-muted-foreground">
                {note}
            </span>
        </>
    );
}

function ChartTooltip({
    active,
    payload,
}: {
    active?: boolean;
    payload?: { payload: Point }[];
}) {
    const point = payload?.[0]?.payload;
    if (!active || !point) {
        return null;
    }
    return (
        <div className="rounded-md border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-sm">
            <div className="font-medium">{formatDate(point.date)}</div>
            <div>Harga: {formatRupiah(point.price)}</div>
            <div>Rata-rata 30 hari: {formatRupiah(point.mean30)}</div>
            <div>Sepekan: {formatPct(point.wow)}</div>
            <div>
                Hujan 7 hari:{' '}
                {point.rain7 === null ? '-' : `${formatNumber(point.rain7)} mm`}
            </div>
            {point.anomaly && <div className="mt-1 font-semibold">Anomali</div>}
            <div className="mt-1 text-muted-foreground">
                Sumber: {point.source}
            </div>
        </div>
    );
}

Dashboard.layout = {
    breadcrumbs: [{ title: 'Ringkasan', href: dashboard() }],
};

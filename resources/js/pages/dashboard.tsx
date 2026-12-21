import { Head, Link, router } from '@inertiajs/react';
import { ArrowRight } from 'lucide-react';
import type { ReactNode } from 'react';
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
import { Delta } from '@/components/delta';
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
            <div className="flex w-full flex-col gap-5 p-4 sm:gap-6 sm:p-6">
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
                        className="group flex min-h-36 flex-col rounded-xl bg-primary p-4 text-primary-foreground transition-opacity hover:opacity-95 sm:p-5"
                    >
                        <span className="text-[13px] leading-snug opacity-80">
                            Anomali 7 hari terakhir
                        </span>
                        <strong className="mt-1.5 block text-3xl leading-none font-semibold tracking-tight sm:text-4xl">
                            {formatNumber(kpis.anomalies_week)}
                        </strong>
                        <span className="mt-auto flex flex-col gap-1 pt-4 text-xs leading-snug opacity-80">
                            <span>
                                Naik ≥15% sepekan dan di luar rentang 30 hari.
                            </span>
                            <span className="inline-flex items-center gap-1 font-medium underline decoration-1 underline-offset-2">
                                Lihat daftar
                                <ArrowRight
                                    className="size-3.5 transition-transform group-hover:translate-x-0.5"
                                    aria-hidden="true"
                                />
                            </span>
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
                            className="flex min-h-36 flex-col rounded-xl border bg-card p-4 transition-colors hover:bg-accent sm:p-5"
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
                    actions={
                        last && (
                            <div className="text-left sm:text-right">
                                <div className="text-xl font-semibold tracking-tight sm:text-2xl">
                                    {formatRupiah(last.price)}
                                </div>
                                <div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground sm:justify-end">
                                    <Delta value={last.wow} compact />
                                    <span>
                                        sepekan · {formatDate(last.date)}
                                    </span>
                                </div>
                            </div>
                        )
                    }
                >
                    <form
                        className="mb-4 grid grid-cols-2 gap-3 rounded-lg bg-muted/60 p-3 sm:grid-cols-[1.5fr_1.5fr_1fr]"
                        onSubmit={(e) => e.preventDefault()}
                        aria-label="Pilih seri grafik"
                    >
                        <label className="col-span-2 grid gap-1.5 text-xs font-medium text-muted-foreground sm:col-span-1">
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
                        <label className="grid gap-1.5 text-xs font-medium text-muted-foreground">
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
                        <label className="grid gap-1.5 text-xs font-medium text-muted-foreground">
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
                            <div className="mb-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-muted-foreground">
                                <LegendItem>
                                    <span
                                        className="h-0.5 w-4 rounded-full"
                                        style={{ background: colors.ink }}
                                    />
                                    Harga harian
                                </LegendItem>
                                <LegendItem>
                                    <svg
                                        width="18"
                                        height="4"
                                        viewBox="0 0 18 4"
                                        aria-hidden="true"
                                    >
                                        <line
                                            x1="0"
                                            y1="2"
                                            x2="18"
                                            y2="2"
                                            stroke={colors.muted}
                                            strokeWidth="1.5"
                                            strokeDasharray="4 3"
                                        />
                                    </svg>
                                    Rata-rata 30 hari
                                </LegendItem>
                                <LegendItem>
                                    <span
                                        className="h-2.5 w-2 rounded-sm"
                                        style={{ background: colors.soft }}
                                    />
                                    Hujan 7 hari
                                </LegendItem>
                                <LegendItem>
                                    <span
                                        className="size-2.5 rounded-full"
                                        style={{ background: colors.alert }}
                                    />
                                    Anomali
                                </LegendItem>
                            </div>
                            <div className="h-64 w-full sm:h-80">
                                <ResponsiveContainer width="100%" height="100%">
                                    <ComposedChart
                                        data={series}
                                        margin={{
                                            top: 8,
                                            right: 2,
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
                                            yAxisId="price"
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
                                        <YAxis
                                            yAxisId="rain"
                                            orientation="right"
                                            hide
                                            domain={[0, 'dataMax']}
                                        />
                                        <Tooltip
                                            content={<ChartTooltip />}
                                            cursor={{
                                                stroke: colors.grid,
                                                strokeWidth: 1,
                                            }}
                                        />
                                        <Bar
                                            yAxisId="rain"
                                            dataKey="rain7"
                                            fill={colors.soft}
                                            fillOpacity={0.7}
                                            isAnimationActive={false}
                                        />
                                        <Line
                                            yAxisId="price"
                                            dataKey="mean30"
                                            stroke={colors.muted}
                                            strokeWidth={1.5}
                                            strokeDasharray="4 4"
                                            dot={false}
                                            isAnimationActive={false}
                                        />
                                        <Line
                                            yAxisId="price"
                                            dataKey="price"
                                            stroke={colors.ink}
                                            strokeWidth={2.25}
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
                                                        strokeWidth={1.5}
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

                <div className="grid gap-5 xl:grid-cols-[3fr_2fr] xl:gap-6">
                    <Panel
                        title="Anomali terbaru"
                        description="Penjelasan adalah dugaan, bukan sebab yang sudah terbukti."
                        actions={
                            <Link
                                href={anomalies.index()}
                                className="inline-flex h-8 items-center gap-1 text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground"
                            >
                                Semua anomali
                                <ArrowRight
                                    className="size-3.5"
                                    aria-hidden="true"
                                />
                            </Link>
                        }
                    >
                        {recent.length === 0 ? (
                            <EmptyState title="Tidak ada anomali">
                                Belum ada harga yang melewati batas anomali.
                            </EmptyState>
                        ) : (
                            <ul className="-mx-2 divide-y">
                                {recent.map((r) => (
                                    <li key={r.id}>
                                        <Link
                                            href={anomalies.show(r.id)}
                                            className="flex items-center justify-between gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-accent"
                                        >
                                            <span className="min-w-0">
                                                <span className="block truncate text-sm font-medium">
                                                    {r.commodity}
                                                </span>
                                                <span className="block truncate text-[13px] text-muted-foreground">
                                                    {r.region} ·{' '}
                                                    {formatDate(r.date)}
                                                </span>
                                            </span>
                                            <span className="flex shrink-0 items-center gap-3">
                                                <Delta value={r.wow} />
                                                <span className="w-20 text-right text-sm font-medium whitespace-nowrap">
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
                                className="inline-flex h-8 items-center gap-1 text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground"
                            >
                                Detail
                                <ArrowRight
                                    className="size-3.5"
                                    aria-hidden="true"
                                />
                            </Link>
                        }
                    >
                        {sources.length === 0 ? (
                            <EmptyState title="Belum ada riwayat">
                                Pipeline belum pernah dijalankan.
                            </EmptyState>
                        ) : (
                            <ul className="-mx-2 divide-y">
                                {sources.map((s) => (
                                    <li
                                        key={s.source}
                                        className="flex items-center justify-between gap-3 px-2 py-3"
                                    >
                                        <span className="min-w-0">
                                            <span className="block text-sm font-medium">
                                                {s.source}
                                            </span>
                                            <span className="block text-[13px] text-muted-foreground">
                                                {formatNumber(s.rows_valid)}{' '}
                                                baris valid ·{' '}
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
        <div className="flex flex-col rounded-xl border bg-card p-4 sm:p-5">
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
            <span className="text-[13px] leading-snug text-muted-foreground">
                {label}
            </span>
            <strong className="mt-1.5 block text-3xl leading-none font-semibold tracking-tight sm:text-4xl">
                {value}
            </strong>
            <span className="mt-auto block pt-4 text-xs leading-snug text-muted-foreground">
                {note}
            </span>
        </>
    );
}

function LegendItem({ children }: { children: ReactNode }) {
    return <span className="inline-flex items-center gap-1.5">{children}</span>;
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
        <div className="min-w-48 rounded-lg border bg-popover px-3 py-2.5 text-xs text-popover-foreground shadow-md">
            <div className="mb-1.5 text-[13px] font-medium">
                {formatDate(point.date)}
            </div>
            <dl className="space-y-1">
                <TooltipRow label="Harga" value={formatRupiah(point.price)} />
                <TooltipRow
                    label="Rata-rata 30 hari"
                    value={formatRupiah(point.mean30)}
                />
                <TooltipRow label="Sepekan" value={formatPct(point.wow)} />
                <TooltipRow
                    label="Hujan 7 hari"
                    value={
                        point.rain7 === null
                            ? '-'
                            : `${formatNumber(point.rain7)} mm`
                    }
                />
            </dl>
            {point.anomaly && (
                <div className="mt-2 inline-flex rounded-full bg-up-soft px-2 py-0.5 font-semibold text-up">
                    Anomali
                </div>
            )}
            <div className="mt-2 text-muted-foreground">
                Sumber: {point.source}
            </div>
        </div>
    );
}

function TooltipRow({ label, value }: { label: string; value: string }) {
    return (
        <div className="flex items-baseline justify-between gap-4">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-medium tabular-nums">{value}</dd>
        </div>
    );
}

Dashboard.layout = {
    breadcrumbs: [{ title: 'Ringkasan', href: dashboard() }],
};

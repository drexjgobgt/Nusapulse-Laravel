import { Head, router } from '@inertiajs/react';
import {
    CartesianGrid,
    Legend,
    Line,
    LineChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';
import { EmptyState } from '@/components/empty-state';
import { NativeSelect } from '@/components/native-select';
import { PageHeader } from '@/components/page-header';
import { Panel } from '@/components/panel';
import { Input } from '@/components/ui/input';
import { useChartColors } from '@/hooks/use-chart-colors';
import { formatDate, formatPct, formatRupiah } from '@/lib/format';
import { compare } from '@/routes';
import type { Option } from '@/types';

type Props = {
    filters: { commodity: number | null; date: string | null };
    commodities: Option[];
    commodity: {
        id: number;
        name: string;
        unit: string;
        wfp_name: string | null;
    } | null;
    rows: {
        region: string;
        price: number;
        wow: number | null;
        anomaly: boolean;
        source: string;
    }[];
    stats: {
        min: number;
        max: number;
        mean: number;
        spread_pct: number | null;
    } | null;
    monthly: {
        month: string;
        national: number | null;
        regions: number | null;
    }[];
};

export default function Compare({
    filters,
    commodities,
    commodity,
    rows,
    stats,
    monthly,
}: Props) {
    const colors = useChartColors();
    const apply = (patch: Partial<Props['filters']>) =>
        router.get(
            compare.url(),
            { ...filters, ...patch },
            { preserveScroll: true },
        );
    const max = stats?.max ?? 0;

    return (
        <>
            <Head title="Bandingkan wilayah" />
            <div className="flex flex-col gap-6 p-4 sm:p-6">
                <PageHeader
                    title="Bandingkan antarwilayah"
                    description="Satu komoditas pada satu tanggal di semua wilayah yang dipantau, ditambah tren bulanan jangka panjang dari WFP."
                />

                <Panel>
                    <form
                        className="grid gap-3 sm:grid-cols-[2fr_1fr]"
                        onSubmit={(e) => e.preventDefault()}
                        aria-label="Pilih komoditas dan tanggal"
                    >
                        <label className="grid gap-1.5 text-xs text-muted-foreground">
                            Komoditas
                            <NativeSelect
                                value={filters.commodity ?? ''}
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
                            Tanggal
                            <Input
                                type="date"
                                className="h-10 bg-card"
                                value={filters.date ?? ''}
                                onChange={(e) =>
                                    e.target.value &&
                                    apply({ date: e.target.value })
                                }
                            />
                        </label>
                    </form>
                </Panel>

                <div className="grid gap-6 xl:grid-cols-[3fr_2fr]">
                    <Panel
                        title={`${commodity?.name ?? 'Komoditas'} pada ${formatDate(filters.date)}`}
                        description="Diurutkan dari yang termurah. Panjang batang sebanding dengan harga."
                    >
                        {rows.length === 0 ? (
                            <EmptyState title="Tidak ada harga di tanggal ini">
                                PIHPS tidak terbit di akhir pekan dan hari
                                libur. Coba tanggal hari kerja.
                            </EmptyState>
                        ) : (
                            <ol className="space-y-3">
                                {rows.map((r) => (
                                    <li key={r.region}>
                                        <div className="flex items-baseline justify-between gap-3 text-sm">
                                            <span className="truncate">
                                                {r.region}
                                            </span>
                                            <span className="shrink-0 font-medium">
                                                {formatRupiah(r.price)}{' '}
                                                <span className="text-xs font-normal text-muted-foreground">
                                                    ({formatPct(r.wow)} sepekan)
                                                </span>
                                            </span>
                                        </div>
                                        <div
                                            className="mt-1 h-2 rounded-sm bg-muted"
                                            aria-hidden="true"
                                        >
                                            <div
                                                className={`h-2 rounded-sm ${r.anomaly ? 'bg-destructive' : 'bg-primary'}`}
                                                style={{
                                                    width: `${max ? (r.price / max) * 100 : 0}%`,
                                                }}
                                            />
                                        </div>
                                        {r.anomaly && (
                                            <span className="text-xs font-medium">
                                                Ditandai anomali
                                            </span>
                                        )}
                                    </li>
                                ))}
                            </ol>
                        )}
                    </Panel>

                    <Panel
                        title="Selisih harga"
                        description="Seberapa jauh wilayah termahal dari yang termurah."
                    >
                        {stats ? (
                            <dl className="grid grid-cols-2 gap-3">
                                <div className="col-span-2 rounded-lg bg-primary p-4 text-primary-foreground">
                                    <dt className="text-xs opacity-80">
                                        Termahal dibanding termurah
                                    </dt>
                                    <dd className="mt-1 text-3xl font-semibold">
                                        {formatPct(stats.spread_pct, false)}
                                    </dd>
                                </div>
                                <div className="rounded-lg border p-3">
                                    <dt className="text-xs text-muted-foreground">
                                        Termurah
                                    </dt>
                                    <dd className="mt-1 font-semibold">
                                        {formatRupiah(stats.min)}
                                    </dd>
                                </div>
                                <div className="rounded-lg border p-3">
                                    <dt className="text-xs text-muted-foreground">
                                        Termahal
                                    </dt>
                                    <dd className="mt-1 font-semibold">
                                        {formatRupiah(stats.max)}
                                    </dd>
                                </div>
                                <div className="col-span-2 rounded-lg border p-3">
                                    <dt className="text-xs text-muted-foreground">
                                        Rata-rata antarwilayah
                                    </dt>
                                    <dd className="mt-1 font-semibold">
                                        {formatRupiah(stats.mean)}
                                    </dd>
                                </div>
                            </dl>
                        ) : (
                            <EmptyState title="Belum bisa dihitung">
                                Perlu harga dari minimal satu wilayah.
                            </EmptyState>
                        )}
                    </Panel>
                </div>

                <Panel
                    title="Tren bulanan 5 tahun (WFP)"
                    description={
                        commodity?.wfp_name
                            ? `Data pasar bulanan WFP untuk "${commodity.wfp_name}". Rata-rata nasional dibanding rata-rata pasar di wilayah yang dipantau. Sumber: WFP VAM lewat HDX.`
                            : 'Komoditas ini belum dipetakan ke nama komoditas WFP. Admin bisa mengisinya di halaman Komoditas.'
                    }
                >
                    {monthly.length === 0 ? (
                        <EmptyState title="Belum ada data WFP">
                            Jalankan impor WFP dari halaman Pipeline, atau{' '}
                            <code className="rounded bg-muted px-1">
                                php artisan nusapulse:import-wfp
                            </code>
                            .
                        </EmptyState>
                    ) : (
                        <figure>
                            <div className="h-72">
                                <ResponsiveContainer width="100%" height="100%">
                                    <LineChart
                                        data={monthly}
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
                                            dataKey="month"
                                            tick={{
                                                fill: colors.text,
                                                fontSize: 11,
                                            }}
                                            stroke={colors.grid}
                                            minTickGap={32}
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
                                            contentStyle={{
                                                background: 'var(--popover)',
                                                border: '1px solid var(--border)',
                                                color: 'var(--popover-foreground)',
                                                fontSize: 12,
                                            }}
                                        />
                                        <Legend
                                            wrapperStyle={{
                                                fontSize: 12,
                                                color: colors.text,
                                            }}
                                        />
                                        <Line
                                            dataKey="national"
                                            name="Rata-rata nasional"
                                            stroke={colors.muted}
                                            strokeDasharray="4 4"
                                            dot={false}
                                            isAnimationActive={false}
                                            connectNulls
                                        />
                                        <Line
                                            dataKey="regions"
                                            name="Pasar di wilayah pantauan"
                                            stroke={colors.ink}
                                            strokeWidth={2}
                                            dot={false}
                                            isAnimationActive={false}
                                            connectNulls
                                        />
                                    </LineChart>
                                </ResponsiveContainer>
                            </div>
                            <figcaption className="sr-only">
                                Tren harga bulanan {commodity?.name} dari WFP
                                selama lima tahun.
                            </figcaption>
                        </figure>
                    )}
                </Panel>
            </div>
        </>
    );
}

Compare.layout = {
    breadcrumbs: [{ title: 'Bandingkan wilayah', href: compare() }],
};

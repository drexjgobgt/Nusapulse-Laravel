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
import { Delta } from '@/components/delta';
import { EmptyState } from '@/components/empty-state';
import { NativeSelect } from '@/components/native-select';
import { PageHeader } from '@/components/page-header';
import { Panel } from '@/components/panel';
import { Input } from '@/components/ui/input';
import { useChartColors } from '@/hooks/use-chart-colors';
import { formatDate, formatPct, formatRupiah } from '@/lib/format';
import { cn } from '@/lib/utils';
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

const monthFmt = new Intl.DateTimeFormat('id-ID', {
    month: 'short',
    year: '2-digit',
    timeZone: 'UTC',
});

function monthLabel(value: string): string {
    return value ? monthFmt.format(new Date(`${value}-01T00:00:00Z`)) : '';
}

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
            <div className="flex w-full flex-col gap-5 p-4 sm:gap-6 sm:p-6">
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
                        <label className="grid gap-1.5 text-xs font-medium text-muted-foreground">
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
                        <label className="grid gap-1.5 text-xs font-medium text-muted-foreground">
                            Tanggal
                            <Input
                                type="date"
                                value={filters.date ?? ''}
                                onChange={(e) =>
                                    e.target.value &&
                                    apply({ date: e.target.value })
                                }
                            />
                        </label>
                    </form>
                </Panel>

                <div className="grid gap-5 xl:grid-cols-[3fr_2fr] xl:gap-6">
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
                            <ol className="space-y-3.5">
                                {rows.map((r, i) => (
                                    <li key={r.region}>
                                        <div className="flex items-baseline justify-between gap-3 text-sm">
                                            <span className="flex min-w-0 items-center gap-2">
                                                <span className="truncate font-medium">
                                                    {r.region}
                                                </span>
                                                {r.anomaly && (
                                                    <span className="shrink-0 rounded-full bg-up-soft px-1.5 py-0.5 text-[11px] font-semibold text-up">
                                                        Anomali
                                                    </span>
                                                )}
                                            </span>
                                            <span className="flex shrink-0 items-center gap-2">
                                                <Delta value={r.wow} />
                                                <span className="font-semibold whitespace-nowrap">
                                                    {formatRupiah(r.price)}
                                                </span>
                                            </span>
                                        </div>
                                        <div
                                            className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted"
                                            aria-hidden="true"
                                        >
                                            <div
                                                className={cn(
                                                    'h-full rounded-full',
                                                    r.anomaly
                                                        ? 'bg-up'
                                                        : i === 0
                                                          ? 'bg-olive'
                                                          : 'bg-primary/75',
                                                )}
                                                style={{
                                                    width: `${max ? (r.price / max) * 100 : 0}%`,
                                                }}
                                            />
                                        </div>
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
                            <dl className="flex flex-col gap-3">
                                <div className="rounded-xl bg-primary p-5 text-primary-foreground">
                                    <dt className="text-[13px] opacity-80">
                                        Termahal dibanding termurah
                                    </dt>
                                    <dd className="mt-1 text-4xl font-semibold tracking-tight sm:text-5xl">
                                        {formatPct(stats.spread_pct, false)}
                                    </dd>
                                </div>
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="rounded-lg border p-3.5">
                                        <dt className="text-xs text-muted-foreground">
                                            Termurah
                                        </dt>
                                        <dd className="mt-1 font-semibold">
                                            {formatRupiah(stats.min)}
                                        </dd>
                                    </div>
                                    <div className="rounded-lg border p-3.5">
                                        <dt className="text-xs text-muted-foreground">
                                            Termahal
                                        </dt>
                                        <dd className="mt-1 font-semibold">
                                            {formatRupiah(stats.max)}
                                        </dd>
                                    </div>
                                </div>
                                <div className="rounded-lg border p-3.5">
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
                            <code className="rounded bg-muted px-1 font-mono">
                                php artisan nusapulse:import-wfp
                            </code>
                            .
                        </EmptyState>
                    ) : (
                        <figure>
                            <div className="h-64 w-full sm:h-80">
                                <ResponsiveContainer width="100%" height="100%">
                                    <LineChart
                                        data={monthly}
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
                                            dataKey="month"
                                            tickFormatter={monthLabel}
                                            tick={{
                                                fill: colors.text,
                                                fontSize: 11,
                                            }}
                                            tickLine={false}
                                            axisLine={false}
                                            minTickGap={36}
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
                                                monthLabel(l)
                                            }
                                            contentStyle={{
                                                background: 'var(--popover)',
                                                border: '1px solid var(--border)',
                                                borderRadius: 10,
                                                color: 'var(--popover-foreground)',
                                                fontSize: 12,
                                            }}
                                        />
                                        <Legend
                                            iconType="plainline"
                                            wrapperStyle={{
                                                fontSize: 12,
                                                color: colors.text,
                                                paddingTop: 8,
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
                                            strokeWidth={2.25}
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

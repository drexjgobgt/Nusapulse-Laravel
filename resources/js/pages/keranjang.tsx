import { Head, Link, router } from '@inertiajs/react';
import { X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
    CartesianGrid,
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
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useChartColors } from '@/hooks/use-chart-colors';
import { formatDate, formatPct, formatRupiah, shortDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { basket as basketRoute, compare } from '@/routes';
import type { Option } from '@/types';

type BasketItem = {
    commodity_id: number;
    name: string;
    category: string;
    unit: string;
    qty: number;
    price: number;
    price_date: string;
    price7: number | null;
    price30: number | null;
    change7_pct: number | null;
    change30_pct: number | null;
    contribution7: number | null;
};

type Comparison = {
    now: number;
    before: number;
    change: number;
    pct: number | null;
    items: number;
};

type RegionRow = {
    region_id: number;
    name: string;
    total: number | null;
    items_available: number;
    items_total: number;
    complete: boolean;
};

type Props = {
    filters: { region: number; qty: Record<string, number> };
    regions: Option[];
    commodities: (Option & { unit: string })[];
    preset: Record<string, number>;
    basket: {
        as_of: string | null;
        items: BasketItem[];
        unavailable: { commodity_id: number; name: string }[];
        totals: { now: number; week: Comparison; month: Comparison };
        series: { date: string; total: number | null }[];
        regions: RegionRow[];
    };
};

type Entry = { id: number; qty: number; input: string };

const qtyFmt = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });

function entriesFrom(qty: Record<string, number>): Entry[] {
    return Object.entries(qty).map(([id, value]) => ({
        id: Number(id),
        qty: Number(value),
        input: String(Number(value)),
    }));
}

function toQty(entries: Entry[]): Record<string, number> {
    const out: Record<string, number> = {};
    entries.forEach((entry) => {
        if (entry.qty > 0) {
            out[String(entry.id)] = entry.qty;
        }
    });
    return out;
}

function signedRupiah(value: number): string {
    if (value === 0) {
        return formatRupiah(0);
    }
    return `${value > 0 ? '+' : '-'}${formatRupiah(Math.abs(value))}`;
}

function qtyLabel(qty: number, unit: string): string {
    return `${qtyFmt.format(qty)} ${unit}`;
}

export default function Keranjang({
    filters,
    regions,
    commodities,
    preset,
    basket,
}: Props) {
    const colors = useChartColors();
    const [regionId, setRegionId] = useState(filters.region);
    const [items, setItems] = useState<Entry[]>(() => entriesFrom(filters.qty));
    const [addId, setAddId] = useState('');

    useEffect(() => {
        setRegionId(filters.region);
        setItems(entriesFrom(filters.qty));
    }, [filters]);

    const commodityById = useMemo(
        () => new Map(commodities.map((c) => [c.id, c])),
        [commodities],
    );
    const grouped = useMemo(() => {
        const map = new Map<string, (Option & { unit: string })[]>();
        commodities.forEach((c) => {
            const key = c.category ?? 'Lainnya';
            map.set(key, [...(map.get(key) ?? []), c]);
        });
        return [...map.entries()];
    }, [commodities]);

    const regionName =
        regions.find((r) => r.id === regionId)?.name ?? 'wilayah';
    const hasLocalItems = items.some((entry) => entry.qty > 0);

    const submit = (entries: Entry[], targetRegion = regionId) => {
        const qty = toQty(entries);
        if (Object.keys(qty).length === 0) {
            return;
        }
        router.get(
            basketRoute.url(),
            { region: targetRegion, qty },
            { preserveScroll: true },
        );
    };

    const changeRegion = (nextRegion: number) => {
        setRegionId(nextRegion);
        if (hasLocalItems) {
            submit(items, nextRegion);
        }
    };

    const addItem = (id: number) => {
        if (!commodityById.has(id) || items.some((entry) => entry.id === id)) {
            return;
        }
        const next = [...items, { id, qty: 1, input: '1' }];
        setItems(next);
        submit(next);
    };

    const removeItem = (id: number) => {
        const next = items.filter((entry) => entry.id !== id);
        setItems(next);
        if (next.some((entry) => entry.qty > 0)) {
            submit(next);
        }
    };

    const applyPreset = () => {
        const next = entriesFrom(preset);
        setItems(next);
        submit(next);
    };

    const updateQty = (id: number, raw: string) => {
        const parsed = Number(raw.replace(',', '.'));
        const qty = Number.isFinite(parsed)
            ? Math.min(99, Math.max(0, parsed))
            : 0;
        setItems(
            items.map((entry) =>
                entry.id === id ? { ...entry, qty, input: raw } : entry,
            ),
        );
    };

    const normalizeQty = (id: number) => {
        setItems(
            items.map((entry) =>
                entry.id === id
                    ? { ...entry, input: String(entry.qty) }
                    : entry,
            ),
        );
    };

    const calculate = (event?: FormEvent<HTMLFormElement>) => {
        event?.preventDefault();
        if (hasLocalItems) {
            submit(items);
        }
    };

    const showResults = hasLocalItems && basket.items.length > 0;
    const selectedRegionKnown = regions.some((r) => r.id === regionId);
    const presentIds = new Set(items.map((entry) => entry.id));

    const contributorRows = basket.items
        .filter((item) => item.contribution7 !== null)
        .map((item) => ({ ...item, contribution: item.contribution7 ?? 0 }));
    const totalAbs = contributorRows.reduce(
        (sum, item) => sum + Math.abs(item.contribution),
        0,
    );
    const contributors = contributorRows
        .filter((item) => item.contribution !== 0)
        .sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution))
        .slice(0, 5);

    const completeRegions = basket.regions.filter((r) => r.complete);
    const partialRegions = basket.regions.filter(
        (r) => r.total !== null && !r.complete,
    );
    const missingRegions = basket.regions.filter((r) => r.total === null);
    const maxComplete = Math.max(
        1,
        ...completeRegions.map((r) => r.total ?? 0),
    );

    const regionButton = (row: RegionRow) => (
        <button
            key={row.region_id}
            type="button"
            onClick={() => changeRegion(row.region_id)}
            aria-pressed={row.region_id === regionId}
            className={cn(
                'inline-flex min-h-11 items-center rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none lg:min-h-0',
                row.region_id === regionId && 'bg-muted/60',
            )}
        >
            {row.name}
        </button>
    );

    return (
        <>
            <Head title="Keranjang pangan" />
            <div className="flex w-full flex-col gap-5 p-4 sm:gap-6 sm:p-6">
                <PageHeader
                    title="Keranjang pangan"
                    description="Susun bahan pokok, pilih wilayah, lalu lihat total belanja hari ini, perubahan 7 dan 30 hari, tren 30 hari, serta perbandingan antarwilayah."
                />

                <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] lg:items-start lg:gap-6">
                    <div className="flex min-w-0 flex-col gap-5 sm:gap-6">
                        {!hasLocalItems && (
                            <Panel>
                                <EmptyState title="Keranjang masih kosong">
                                    <p>
                                        Tambah bahan di panel Atur keranjang
                                        atau pakai preset keluarga untuk mulai
                                        menghitung.
                                    </p>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        className="mt-4 h-11 lg:h-10"
                                        onClick={applyPreset}
                                    >
                                        Pakai preset keluarga
                                    </Button>
                                </EmptyState>
                            </Panel>
                        )}

                        {hasLocalItems && basket.items.length === 0 && (
                            <Panel>
                                <EmptyState title="Belum ada data harga di wilayah ini">
                                    <p>
                                        {basket.unavailable.length > 0
                                            ? `${regionName} belum punya harga untuk ${basket.unavailable.map((u) => u.name).join(', ')}.`
                                            : `${regionName} belum punya harga untuk bahan di keranjang ini.`}{' '}
                                        Coba pilih wilayah lain di panel
                                        Bandingkan wilayah.
                                    </p>
                                </EmptyState>
                            </Panel>
                        )}

                        {showResults && (
                            <>
                                <Panel
                                    title={`Total keranjang di ${regionName}`}
                                    description={
                                        basket.as_of
                                            ? `Harga eceran PIHPS terakhir sampai ${formatDate(basket.as_of)}.`
                                            : undefined
                                    }
                                >
                                    <p className="text-4xl leading-none font-semibold tracking-tight tabular-nums sm:text-5xl">
                                        {formatRupiah(basket.totals.now)}
                                    </p>
                                    <p className="mt-2 text-sm text-muted-foreground">
                                        Harga eceran PIHPS; perkiraan, bukan
                                        pengeluaran aktual.
                                    </p>

                                    <div className="mt-5 grid grid-cols-2 gap-3">
                                        {(
                                            [
                                                [
                                                    '7 hari',
                                                    basket.totals.week,
                                                    'sepekan',
                                                ],
                                                [
                                                    '30 hari',
                                                    basket.totals.month,
                                                    '30 hari',
                                                ],
                                            ] as const
                                        ).map(([label, item, deltaLabel]) => (
                                            <div
                                                key={label}
                                                className="rounded-lg border p-3.5"
                                            >
                                                <div className="text-xs text-muted-foreground">
                                                    {label}
                                                </div>
                                                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                                                    <Delta
                                                        value={item.pct}
                                                        label={deltaLabel}
                                                    />
                                                    <span className="text-sm font-medium tabular-nums">
                                                        {item.items > 0
                                                            ? signedRupiah(
                                                                  item.change,
                                                              )
                                                            : '-'}
                                                    </span>
                                                </div>
                                                <div className="mt-1.5 text-xs text-muted-foreground">
                                                    {item.items > 0
                                                        ? `${item.items} bahan dibandingkan`
                                                        : 'Belum ada pembanding'}
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    {basket.unavailable.length > 0 && (
                                        <p className="mt-4 rounded-lg border px-3 py-2.5 text-sm text-muted-foreground">
                                            Tidak tersedia di {regionName}:{' '}
                                            {basket.unavailable
                                                .map((u) => u.name)
                                                .join(', ')}
                                            . Tidak ikut dihitung sebagai Rp 0.
                                        </p>
                                    )}

                                    <figure className="mt-6">
                                        <figcaption className="mb-2 text-[13px] font-medium">
                                            Tren total keranjang 30 hari
                                        </figcaption>
                                        <div className="h-56 w-full sm:h-64">
                                            <ResponsiveContainer
                                                width="100%"
                                                height="100%"
                                            >
                                                <LineChart
                                                    data={basket.series}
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
                                                        tickFormatter={
                                                            shortDate
                                                        }
                                                        tick={{
                                                            fill: colors.text,
                                                            fontSize: 11,
                                                        }}
                                                        tickLine={false}
                                                        axisLine={false}
                                                        minTickGap={36}
                                                    />
                                                    <YAxis
                                                        tickFormatter={(
                                                            value: number,
                                                        ) =>
                                                            `${Math.round(value / 1000)}rb`
                                                        }
                                                        tick={{
                                                            fill: colors.text,
                                                            fontSize: 11,
                                                        }}
                                                        tickLine={false}
                                                        axisLine={false}
                                                        width={44}
                                                        domain={[
                                                            'auto',
                                                            'auto',
                                                        ]}
                                                    />
                                                    <Tooltip
                                                        formatter={(
                                                            value: number,
                                                        ) =>
                                                            formatRupiah(value)
                                                        }
                                                        labelFormatter={(
                                                            value: string,
                                                        ) => formatDate(value)}
                                                        contentStyle={{
                                                            background:
                                                                'var(--popover)',
                                                            border: '1px solid var(--border)',
                                                            borderRadius: 10,
                                                            color: 'var(--popover-foreground)',
                                                            fontSize: 12,
                                                        }}
                                                    />
                                                    <Line
                                                        dataKey="total"
                                                        name="Total keranjang"
                                                        stroke={colors.ink}
                                                        strokeWidth={2.25}
                                                        dot={false}
                                                        isAnimationActive={
                                                            false
                                                        }
                                                        connectNulls={false}
                                                    />
                                                </LineChart>
                                            </ResponsiveContainer>
                                        </div>
                                        <p className="mt-2 text-xs text-muted-foreground">
                                            Garis dimulai setelah semua bahan di
                                            keranjang punya harga.
                                        </p>
                                    </figure>
                                </Panel>

                                <Panel
                                    title="Rincian bahan"
                                    description="Harga per satuan di wilayah terpilih. Kontribusi adalah selisih rupiah sepekan untuk jumlah yang dipilih."
                                >
                                    <div className="hidden overflow-x-auto lg:block">
                                        <table className="w-full text-sm">
                                            <thead>
                                                <tr className="border-b text-left text-xs text-muted-foreground">
                                                    <th className="py-2 pr-3 font-medium">
                                                        Bahan
                                                    </th>
                                                    <th className="py-2 pr-3 text-right font-medium">
                                                        Jumlah
                                                    </th>
                                                    <th className="py-2 pr-3 text-right font-medium">
                                                        Harga
                                                    </th>
                                                    <th className="py-2 pr-3 text-right font-medium">
                                                        7 hari
                                                    </th>
                                                    <th className="py-2 pr-3 text-right font-medium">
                                                        30 hari
                                                    </th>
                                                    <th className="py-2 text-right font-medium">
                                                        Kontribusi 7 hari
                                                    </th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y">
                                                {basket.items.map((item) => (
                                                    <tr key={item.commodity_id}>
                                                        <td className="py-2.5 pr-3 font-medium">
                                                            {item.name}
                                                        </td>
                                                        <td className="py-2.5 pr-3 text-right whitespace-nowrap tabular-nums">
                                                            {qtyLabel(
                                                                item.qty,
                                                                item.unit,
                                                            )}
                                                        </td>
                                                        <td className="py-2.5 pr-3 text-right whitespace-nowrap tabular-nums">
                                                            {formatRupiah(
                                                                item.price,
                                                            )}
                                                        </td>
                                                        <td className="py-2.5 pr-3 text-right">
                                                            <Delta
                                                                value={
                                                                    item.change7_pct
                                                                }
                                                                compact
                                                            />
                                                        </td>
                                                        <td className="py-2.5 pr-3 text-right">
                                                            <Delta
                                                                value={
                                                                    item.change30_pct
                                                                }
                                                                label="30 hari"
                                                                compact
                                                            />
                                                        </td>
                                                        <td className="py-2.5 text-right whitespace-nowrap tabular-nums">
                                                            {item.contribution7 ===
                                                            null
                                                                ? '-'
                                                                : signedRupiah(
                                                                      item.contribution7,
                                                                  )}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>

                                    <ul className="flex flex-col gap-3 lg:hidden">
                                        {basket.items.map((item) => (
                                            <li
                                                key={item.commodity_id}
                                                className="rounded-lg border p-3"
                                            >
                                                <div className="flex items-baseline justify-between gap-3">
                                                    <span className="min-w-0 text-sm font-medium">
                                                        {item.name}
                                                    </span>
                                                    <span className="shrink-0 text-sm font-semibold whitespace-nowrap tabular-nums">
                                                        {formatRupiah(
                                                            item.price,
                                                        )}
                                                    </span>
                                                </div>
                                                <div className="mt-1 text-xs text-muted-foreground">
                                                    {qtyLabel(
                                                        item.qty,
                                                        item.unit,
                                                    )}{' '}
                                                    × {formatRupiah(item.price)}
                                                </div>
                                                <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                                                    <div>
                                                        <dt className="text-muted-foreground">
                                                            7 hari
                                                        </dt>
                                                        <dd className="mt-0.5">
                                                            <Delta
                                                                value={
                                                                    item.change7_pct
                                                                }
                                                                compact
                                                            />
                                                        </dd>
                                                    </div>
                                                    <div>
                                                        <dt className="text-muted-foreground">
                                                            30 hari
                                                        </dt>
                                                        <dd className="mt-0.5">
                                                            <Delta
                                                                value={
                                                                    item.change30_pct
                                                                }
                                                                label="30 hari"
                                                                compact
                                                            />
                                                        </dd>
                                                    </div>
                                                    <div className="col-span-2">
                                                        <dt className="text-muted-foreground">
                                                            Kontribusi 7 hari
                                                        </dt>
                                                        <dd className="mt-0.5 font-medium tabular-nums">
                                                            {item.contribution7 ===
                                                            null
                                                                ? '-'
                                                                : signedRupiah(
                                                                      item.contribution7,
                                                                  )}
                                                        </dd>
                                                    </div>
                                                </dl>
                                            </li>
                                        ))}
                                    </ul>
                                </Panel>

                                <Panel
                                    title="Penyumbang perubahan"
                                    description="Bahan dengan kontribusi terbesar terhadap selisih total sepekan."
                                >
                                    {contributorRows.length === 0 ? (
                                        <EmptyState title="Belum ada pembanding sepekan">
                                            Belum ada bahan di keranjang ini
                                            yang punya harga pembanding 7 hari.
                                        </EmptyState>
                                    ) : contributors.length === 0 ? (
                                        <p className="text-sm text-muted-foreground">
                                            Tidak ada perubahan harga sepekan
                                            pada bahan di keranjang ini.
                                        </p>
                                    ) : (
                                        <ol className="divide-y">
                                            {contributors.map((item) => (
                                                <li
                                                    key={item.commodity_id}
                                                    className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2.5 first:pt-0 last:pb-0"
                                                >
                                                    <Link
                                                        href={`${compare.url()}?commodity=${item.commodity_id}`}
                                                        className="min-w-0 text-sm font-medium underline-offset-2 hover:underline"
                                                    >
                                                        {item.name}
                                                    </Link>
                                                    <span className="flex shrink-0 items-baseline gap-3 text-sm tabular-nums">
                                                        <span
                                                            className={cn(
                                                                'font-medium',
                                                                item.contribution >
                                                                    0 &&
                                                                    'text-up',
                                                                item.contribution <
                                                                    0 &&
                                                                    'text-down',
                                                            )}
                                                        >
                                                            {signedRupiah(
                                                                item.contribution,
                                                            )}
                                                        </span>
                                                        <span className="w-12 text-right text-xs text-muted-foreground">
                                                            {formatPct(
                                                                totalAbs > 0
                                                                    ? (Math.abs(
                                                                          item.contribution,
                                                                      ) /
                                                                          totalAbs) *
                                                                          100
                                                                    : 0,
                                                                false,
                                                            )}
                                                        </span>
                                                    </span>
                                                </li>
                                            ))}
                                        </ol>
                                    )}
                                </Panel>
                            </>
                        )}
                    </div>

                    <Panel
                        title="Atur keranjang"
                        description="Ubah wilayah dan jumlah bahan, lalu hitung ulang."
                        className="min-w-0"
                    >
                        <form
                            onSubmit={calculate}
                            className="flex flex-col gap-4"
                        >
                            <label className="grid gap-1.5 text-xs font-medium text-muted-foreground">
                                Wilayah
                                <NativeSelect
                                    value={regionId}
                                    onChange={(e) =>
                                        changeRegion(Number(e.target.value))
                                    }
                                >
                                    {!selectedRegionKnown && regionId > 0 && (
                                        <option value={regionId}>
                                            Wilayah terpilih
                                        </option>
                                    )}
                                    {regions.map((region) => (
                                        <option
                                            key={region.id}
                                            value={region.id}
                                        >
                                            {region.name}
                                        </option>
                                    ))}
                                </NativeSelect>
                            </label>

                            <div className="flex flex-col gap-2">
                                <span className="text-xs font-medium text-muted-foreground">
                                    Bahan di keranjang
                                </span>
                                {items.length === 0 ? (
                                    <p className="rounded-lg border border-dashed px-3 py-3 text-sm text-muted-foreground">
                                        Belum ada bahan dipilih.
                                    </p>
                                ) : (
                                    <ul className="flex flex-col gap-2">
                                        {items.map((entry) => {
                                            const commodity = commodityById.get(
                                                entry.id,
                                            );
                                            if (!commodity) {
                                                return null;
                                            }
                                            const unavailable =
                                                basket.unavailable.some(
                                                    (u) =>
                                                        u.commodity_id ===
                                                        entry.id,
                                                );
                                            return (
                                                <li
                                                    key={entry.id}
                                                    className="flex items-center gap-2"
                                                >
                                                    <div className="min-w-0 flex-1">
                                                        <div className="truncate text-sm font-medium">
                                                            {commodity.name}
                                                        </div>
                                                        <div className="text-xs text-muted-foreground">
                                                            {unavailable
                                                                ? 'Tidak tersedia di wilayah ini'
                                                                : commodity.unit}
                                                        </div>
                                                    </div>
                                                    <Input
                                                        type="number"
                                                        min={0}
                                                        max={99}
                                                        step={0.25}
                                                        inputMode="decimal"
                                                        aria-label={`Jumlah ${commodity.name}`}
                                                        value={entry.input}
                                                        onChange={(e) =>
                                                            updateQty(
                                                                entry.id,
                                                                e.target.value,
                                                            )
                                                        }
                                                        onBlur={() =>
                                                            normalizeQty(
                                                                entry.id,
                                                            )
                                                        }
                                                        className="w-20 shrink-0 text-right tabular-nums sm:w-24"
                                                    />
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="icon"
                                                        aria-label={`Hapus ${commodity.name}`}
                                                        onClick={() =>
                                                            removeItem(entry.id)
                                                        }
                                                        className="size-11 shrink-0 sm:size-10"
                                                    >
                                                        <X aria-hidden="true" />
                                                    </Button>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                )}
                            </div>

                            <label className="grid gap-1.5 text-xs font-medium text-muted-foreground">
                                Tambah bahan
                                <NativeSelect
                                    value={addId}
                                    onChange={(e) => {
                                        const id = Number(e.target.value);
                                        setAddId('');
                                        if (id) {
                                            addItem(id);
                                        }
                                    }}
                                >
                                    <option value="">Pilih bahan…</option>
                                    {grouped.map(([category, list]) => {
                                        const options = list.filter(
                                            (c) => !presentIds.has(c.id),
                                        );
                                        if (options.length === 0) {
                                            return null;
                                        }
                                        return (
                                            <optgroup
                                                key={category}
                                                label={category}
                                            >
                                                {options.map((c) => (
                                                    <option
                                                        key={c.id}
                                                        value={c.id}
                                                    >
                                                        {c.name}
                                                    </option>
                                                ))}
                                            </optgroup>
                                        );
                                    })}
                                </NativeSelect>
                            </label>

                            <div className="flex flex-wrap gap-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    className="h-11 flex-1 lg:h-10"
                                    onClick={applyPreset}
                                >
                                    Pakai preset keluarga
                                </Button>
                                <Button
                                    type="submit"
                                    className="h-11 flex-1 lg:h-10"
                                    disabled={!hasLocalItems}
                                >
                                    Hitung keranjang
                                </Button>
                            </div>
                            <p className="text-xs leading-relaxed text-muted-foreground">
                                Perubahan jumlah berlaku setelah menekan Hitung
                                keranjang. Tautan halaman ini bisa dibagikan.
                            </p>
                        </form>
                    </Panel>
                </div>

                {hasLocalItems && basket.regions.length > 0 && (
                    <Panel
                        title="Bandingkan wilayah"
                        description="Total keranjang yang sama di semua wilayah. Hanya wilayah dengan semua bahan yang ikut diperingkat."
                    >
                        {basket.items.length === 0 ? (
                            <p className="text-sm text-muted-foreground">
                                Pilih wilayah lain di daftar bawah untuk melihat
                                harga di sana.
                            </p>
                        ) : null}

                        {completeRegions.length > 0 && (
                            <div>
                                <h3 className="mb-3 text-[13px] font-medium">
                                    Peringkat lengkap
                                </h3>
                                <ol className="space-y-3.5">
                                    {completeRegions.map((row, i) => (
                                        <li key={row.region_id}>
                                            <div className="flex items-baseline justify-between gap-3 text-sm">
                                                <span className="flex min-w-0 flex-wrap items-center gap-2">
                                                    {regionButton(row)}
                                                    {i === 0 && (
                                                        <span className="shrink-0 rounded-full bg-olive-soft px-1.5 py-0.5 text-[11px] font-semibold text-foreground">
                                                            Termurah
                                                        </span>
                                                    )}
                                                </span>
                                                <span className="shrink-0 font-semibold whitespace-nowrap tabular-nums">
                                                    {formatRupiah(row.total)}
                                                </span>
                                            </div>
                                            <div
                                                className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted"
                                                aria-hidden="true"
                                            >
                                                <div
                                                    className={cn(
                                                        'h-full rounded-full',
                                                        i === 0
                                                            ? 'bg-olive'
                                                            : 'bg-primary/75',
                                                    )}
                                                    style={{
                                                        width: `${maxComplete ? ((row.total ?? 0) / maxComplete) * 100 : 0}%`,
                                                    }}
                                                />
                                            </div>
                                        </li>
                                    ))}
                                </ol>
                            </div>
                        )}

                        {partialRegions.length > 0 && (
                            <div
                                className={cn(
                                    completeRegions.length > 0 && 'mt-6',
                                )}
                            >
                                <h3 className="text-[13px] font-medium">
                                    Data belum lengkap
                                </h3>
                                <p className="mt-1 mb-3 text-xs text-muted-foreground">
                                    Wilayah ini belum punya semua bahan di
                                    keranjang. Subtotalnya tidak ikut
                                    diperingkat.
                                </p>
                                <ul className="divide-y">
                                    {partialRegions.map((row) => (
                                        <li
                                            key={row.region_id}
                                            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2 first:pt-0 last:pb-0"
                                        >
                                            <span className="flex min-w-0 flex-wrap items-center gap-2">
                                                {regionButton(row)}
                                                <span className="text-xs text-muted-foreground">
                                                    {row.items_available}/
                                                    {row.items_total} bahan
                                                </span>
                                            </span>
                                            <span className="shrink-0 text-sm font-medium whitespace-nowrap tabular-nums">
                                                {formatRupiah(row.total)}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        {missingRegions.length > 0 && (
                            <div
                                className={cn(
                                    (completeRegions.length > 0 ||
                                        partialRegions.length > 0) &&
                                        'mt-6',
                                )}
                            >
                                <h3 className="text-[13px] font-medium">
                                    Belum ada data
                                </h3>
                                <ul className="mt-2 divide-y">
                                    {missingRegions.map((row) => (
                                        <li
                                            key={row.region_id}
                                            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2 first:pt-0 last:pb-0"
                                        >
                                            {regionButton(row)}
                                            <span className="shrink-0 text-sm text-muted-foreground">
                                                Belum ada data
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </Panel>
                )}
            </div>
        </>
    );
}

Keranjang.layout = {
    breadcrumbs: [{ title: 'Keranjang pangan', href: basketRoute() }],
};

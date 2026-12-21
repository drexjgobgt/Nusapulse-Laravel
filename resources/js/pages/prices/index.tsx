import { Head, Link } from '@inertiajs/react';
import { Download } from 'lucide-react';
import { Delta } from '@/components/delta';
import { EmptyState } from '@/components/empty-state';
import { FreshnessNotice } from '@/components/freshness-notice';
import { filterQuery, MetricFilters } from '@/components/metric-filters';
import type { MetricFilterValues } from '@/components/metric-filters';
import { PageHeader } from '@/components/page-header';
import { Pagination } from '@/components/pagination';
import { Panel } from '@/components/panel';
import { Button } from '@/components/ui/button';
import { formatDate, formatRupiah } from '@/lib/format';
import anomalies from '@/routes/anomalies';
import prices from '@/routes/prices';
import type { Freshness, Option, Paginated } from '@/types';

type Row = {
    id: number;
    date: string;
    commodity: string;
    unit: string;
    region: string;
    price: number;
    dod: number | null;
    wow: number | null;
    z: number | null;
    anomaly: boolean;
    source: string;
};

function AnomalyTag() {
    return (
        <span className="ml-1.5 inline-flex shrink-0 items-center rounded-full bg-up-soft px-1.5 py-0.5 align-middle text-[11px] font-semibold text-up">
            Anomali
        </span>
    );
}

function CommodityName({ row }: { row: Row }) {
    if (!row.anomaly) {
        return <span>{row.commodity}</span>;
    }
    return (
        <Link
            href={anomalies.show(row.id)}
            className="font-medium underline decoration-from-font underline-offset-4"
        >
            {row.commodity}
            <span className="sr-only"> (anomali, buka analisis)</span>
            <AnomalyTag />
        </Link>
    );
}

export default function PriceIndex({
    filters,
    commodities,
    regions,
    freshness,
    prices: page,
}: {
    filters: MetricFilterValues;
    commodities: Option[];
    regions: Option[];
    freshness: Freshness;
    prices: Paginated<Row>;
}) {
    return (
        <>
            <Head title="Harga harian" />
            <div className="flex w-full flex-col gap-5 p-4 sm:gap-6 sm:p-6">
                <PageHeader
                    title="Harga harian"
                    description="Satu harga per wilayah, komoditas, dan tanggal. Bila dua sumber melapor, PIHPS Bank Indonesia dipakai lebih dulu."
                    actions={
                        <Button asChild variant="outline">
                            <a
                                href={
                                    prices.export.url() + filterQuery(filters)
                                }
                                download
                            >
                                <Download aria-hidden="true" />
                                Unduh CSV
                            </a>
                        </Button>
                    }
                />
                <FreshnessNotice freshness={freshness} />
                <Panel>
                    <MetricFilters
                        action={prices.index.url()}
                        filters={filters}
                        commodities={commodities}
                        regions={regions}
                    />
                </Panel>
                <Panel className="p-0 sm:p-0">
                    {page.data.length === 0 ? (
                        <div className="p-4 sm:p-5">
                            <EmptyState title="Tidak ada harga untuk filter ini">
                                Coba longgarkan rentang tanggal atau pilih semua
                                wilayah.
                            </EmptyState>
                        </div>
                    ) : (
                        <>
                            {/* Layar lebar: tabel penuh, harga dan perubahan sejajar. */}
                            <div className="hidden lg:block">
                                <table className="w-full text-sm">
                                    <caption className="sr-only">
                                        Daftar harga harian
                                    </caption>
                                    <thead>
                                        <tr className="border-b text-left text-xs text-muted-foreground">
                                            <th
                                                scope="col"
                                                className="py-3 pr-3 pl-5 font-medium"
                                            >
                                                Tanggal
                                            </th>
                                            <th
                                                scope="col"
                                                className="py-3 pr-3 font-medium"
                                            >
                                                Komoditas
                                            </th>
                                            <th
                                                scope="col"
                                                className="py-3 pr-3 font-medium"
                                            >
                                                Wilayah
                                            </th>
                                            <th
                                                scope="col"
                                                className="py-3 pr-3 text-right font-medium"
                                            >
                                                Harga
                                            </th>
                                            <th
                                                scope="col"
                                                className="py-3 pr-3 text-right font-medium"
                                            >
                                                Harian
                                            </th>
                                            <th
                                                scope="col"
                                                className="py-3 pr-3 text-right font-medium"
                                            >
                                                Sepekan
                                            </th>
                                            <th
                                                scope="col"
                                                className="py-3 pr-3 text-right font-medium"
                                            >
                                                Skor z
                                            </th>
                                            <th
                                                scope="col"
                                                className="py-3 pr-5 font-medium"
                                            >
                                                Sumber
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {page.data.map((r) => (
                                            <tr
                                                key={r.id}
                                                className={`border-b transition-colors last:border-0 hover:bg-accent/60 ${r.anomaly ? 'bg-up-soft/35' : ''}`}
                                            >
                                                <td className="py-2.5 pr-3 pl-5 whitespace-nowrap text-muted-foreground">
                                                    {formatDate(r.date)}
                                                </td>
                                                <td className="py-2.5 pr-3">
                                                    <CommodityName row={r} />
                                                </td>
                                                <td className="py-2.5 pr-3 whitespace-nowrap">
                                                    {r.region}
                                                </td>
                                                <td className="py-2.5 pr-3 text-right font-medium whitespace-nowrap">
                                                    {formatRupiah(r.price)}
                                                    <span className="text-xs font-normal text-muted-foreground">
                                                        /{r.unit}
                                                    </span>
                                                </td>
                                                <td className="py-2.5 pr-3 text-right">
                                                    <Delta
                                                        value={r.dod}
                                                        label="harian"
                                                        compact
                                                    />
                                                </td>
                                                <td className="py-2.5 pr-3 text-right">
                                                    <Delta
                                                        value={r.wow}
                                                        compact
                                                    />
                                                </td>
                                                <td className="py-2.5 pr-3 text-right text-muted-foreground">
                                                    {r.z === null
                                                        ? '-'
                                                        : r.z.toLocaleString(
                                                              'id-ID',
                                                          )}
                                                </td>
                                                <td className="py-2.5 pr-5 text-xs text-muted-foreground">
                                                    {r.source}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {/* Ponsel & tablet: baris ringkas yang memuat harga lebih dulu. */}
                            <ul className="divide-y lg:hidden">
                                {page.data.map((r) => (
                                    <li
                                        key={r.id}
                                        className={`px-4 py-3.5 sm:px-5 ${r.anomaly ? 'bg-up-soft/35' : ''}`}
                                    >
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="min-w-0">
                                                <p className="text-sm leading-snug font-medium">
                                                    <CommodityName row={r} />
                                                </p>
                                                <p className="mt-0.5 truncate text-[13px] text-muted-foreground">
                                                    {r.region} ·{' '}
                                                    {formatDate(r.date)}
                                                </p>
                                            </div>
                                            <div className="shrink-0 text-right">
                                                <p className="text-[15px] font-semibold whitespace-nowrap">
                                                    {formatRupiah(r.price)}
                                                    <span className="text-xs font-normal text-muted-foreground">
                                                        /{r.unit}
                                                    </span>
                                                </p>
                                                <Delta
                                                    value={r.wow}
                                                    className="mt-1"
                                                />
                                            </div>
                                        </div>
                                        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                                            <span className="inline-flex items-center gap-1">
                                                Harian:
                                                <Delta
                                                    value={r.dod}
                                                    label="harian"
                                                    compact
                                                />
                                            </span>
                                            {r.z !== null && (
                                                <span>
                                                    Skor z{' '}
                                                    {r.z.toLocaleString(
                                                        'id-ID',
                                                    )}
                                                </span>
                                            )}
                                            <span>{r.source}</span>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </>
                    )}
                    <div className="px-4 pb-4 sm:px-5 sm:pb-5">
                        <Pagination page={page} />
                    </div>
                </Panel>
            </div>
        </>
    );
}

PriceIndex.layout = {
    breadcrumbs: [{ title: 'Harga harian', href: prices.index() }],
};

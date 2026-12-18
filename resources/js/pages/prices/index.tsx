import { Head, Link } from '@inertiajs/react';
import { Download } from 'lucide-react';
import { EmptyState } from '@/components/empty-state';
import { FreshnessNotice } from '@/components/freshness-notice';
import { filterQuery, MetricFilters } from '@/components/metric-filters';
import type { MetricFilterValues } from '@/components/metric-filters';
import { PageHeader } from '@/components/page-header';
import { Pagination } from '@/components/pagination';
import { Panel } from '@/components/panel';
import { Button } from '@/components/ui/button';
import { formatDate, formatPct, formatRupiah } from '@/lib/format';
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
            <div className="flex flex-col gap-6 p-4 sm:p-6">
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
                <Panel>
                    {page.data.length === 0 ? (
                        <EmptyState title="Tidak ada harga untuk filter ini">
                            Coba longgarkan rentang tanggal atau pilih semua
                            wilayah.
                        </EmptyState>
                    ) : (
                        <div
                            className="overflow-x-auto"
                            tabIndex={0}
                            role="region"
                            aria-label="Tabel, bisa digeser ke samping"
                        >
                            <table className="w-full min-w-[720px] text-sm">
                                <caption className="sr-only">
                                    Daftar harga harian
                                </caption>
                                <thead>
                                    <tr className="border-b text-left text-xs text-muted-foreground">
                                        <th
                                            scope="col"
                                            className="py-2 pr-3 font-normal"
                                        >
                                            Tanggal
                                        </th>
                                        <th
                                            scope="col"
                                            className="py-2 pr-3 font-normal"
                                        >
                                            Komoditas
                                        </th>
                                        <th
                                            scope="col"
                                            className="py-2 pr-3 font-normal"
                                        >
                                            Wilayah
                                        </th>
                                        <th
                                            scope="col"
                                            className="py-2 pr-3 text-right font-normal"
                                        >
                                            Harga
                                        </th>
                                        <th
                                            scope="col"
                                            className="py-2 pr-3 text-right font-normal"
                                        >
                                            Harian
                                        </th>
                                        <th
                                            scope="col"
                                            className="py-2 pr-3 text-right font-normal"
                                        >
                                            Sepekan
                                        </th>
                                        <th
                                            scope="col"
                                            className="py-2 pr-3 text-right font-normal"
                                        >
                                            Skor z
                                        </th>
                                        <th
                                            scope="col"
                                            className="py-2 font-normal"
                                        >
                                            Sumber
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {page.data.map((r) => (
                                        <tr
                                            key={r.id}
                                            className="border-b last:border-0"
                                        >
                                            <td className="py-2.5 pr-3 whitespace-nowrap">
                                                {formatDate(r.date)}
                                            </td>
                                            <td className="py-2.5 pr-3">
                                                {r.anomaly ? (
                                                    <Link
                                                        href={anomalies.show(
                                                            r.id,
                                                        )}
                                                        className="font-medium underline underline-offset-4"
                                                    >
                                                        {r.commodity}
                                                        <span className="sr-only">
                                                            {' '}
                                                            (anomali)
                                                        </span>
                                                    </Link>
                                                ) : (
                                                    r.commodity
                                                )}
                                            </td>
                                            <td className="py-2.5 pr-3">
                                                {r.region}
                                            </td>
                                            <td className="py-2.5 pr-3 text-right whitespace-nowrap">
                                                {formatRupiah(r.price)}
                                                <span className="text-xs text-muted-foreground">
                                                    /{r.unit}
                                                </span>
                                            </td>
                                            <td className="py-2.5 pr-3 text-right">
                                                {formatPct(r.dod)}
                                            </td>
                                            <td
                                                className={`py-2.5 pr-3 text-right ${r.anomaly ? 'font-semibold' : ''}`}
                                            >
                                                {formatPct(r.wow)}
                                            </td>
                                            <td className="py-2.5 pr-3 text-right">
                                                {r.z === null
                                                    ? '-'
                                                    : r.z.toLocaleString(
                                                          'id-ID',
                                                      )}
                                            </td>
                                            <td className="py-2.5 text-xs text-muted-foreground">
                                                {r.source}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                    <Pagination page={page} />
                </Panel>
            </div>
        </>
    );
}

PriceIndex.layout = {
    breadcrumbs: [{ title: 'Harga harian', href: prices.index() }],
};

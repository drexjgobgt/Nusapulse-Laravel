import { Head, Link } from '@inertiajs/react';
import { Download } from 'lucide-react';
import { categoryLabel, providerLabel } from '@/components/category-label';
import { EmptyState } from '@/components/empty-state';
import { filterQuery, MetricFilters } from '@/components/metric-filters';
import type { MetricFilterValues } from '@/components/metric-filters';
import { PageHeader } from '@/components/page-header';
import { Pagination } from '@/components/pagination';
import { Panel } from '@/components/panel';
import { Button } from '@/components/ui/button';
import { formatDate, formatPct, formatRupiah } from '@/lib/format';
import anomaliesRoute from '@/routes/anomalies';
import type { Option, Paginated } from '@/types';

type Row = {
    id: number;
    date: string;
    commodity: string;
    region: string;
    price: number;
    wow: number;
    z: number | null;
    category: string | null;
    summary: string | null;
    provider: string | null;
};

export default function AnomalyIndex({
    filters,
    commodities,
    regions,
    anomalies,
}: {
    filters: MetricFilterValues;
    commodities: Option[];
    regions: Option[];
    anomalies: Paginated<Row>;
}) {
    return (
        <>
            <Head title="Anomali" />
            <div className="flex flex-col gap-6 p-4 sm:p-6">
                <PageHeader
                    title="Anomali harga"
                    description="Harga ditandai bila naik minimal 15% dibanding sepekan sebelumnya dan skor z di atas 2,5 terhadap 30 hari sebelumnya. Penjelasan di bawah adalah dugaan."
                    actions={
                        <Button asChild variant="outline">
                            <a
                                href={
                                    anomaliesRoute.export.url() +
                                    filterQuery(filters)
                                }
                                download
                            >
                                <Download aria-hidden="true" />
                                Unduh CSV
                            </a>
                        </Button>
                    }
                />
                <Panel>
                    <MetricFilters
                        action={anomaliesRoute.index.url()}
                        filters={filters}
                        commodities={commodities}
                        regions={regions}
                    />
                </Panel>

                {anomalies.data.length === 0 ? (
                    <EmptyState title="Tidak ada anomali untuk filter ini">
                        Belum ada harga yang melewati kedua batas pada rentang
                        ini.
                    </EmptyState>
                ) : (
                    <ul className="grid gap-3 lg:grid-cols-2">
                        {anomalies.data.map((a) => (
                            <li key={a.id}>
                                <Link
                                    href={anomaliesRoute.show(a.id)}
                                    className="flex h-full flex-col rounded-xl border bg-card p-4 hover:bg-accent sm:p-5"
                                >
                                    <span className="flex items-start justify-between gap-3">
                                        <span className="min-w-0">
                                            <span className="block font-semibold">
                                                {a.commodity}
                                            </span>
                                            <span className="block text-sm text-muted-foreground">
                                                {a.region}, {formatDate(a.date)}
                                            </span>
                                        </span>
                                        <span className="shrink-0 text-right">
                                            <span className="block text-lg font-semibold">
                                                {formatPct(a.wow)}
                                            </span>
                                            <span className="block text-xs text-muted-foreground">
                                                {formatRupiah(a.price)}
                                            </span>
                                        </span>
                                    </span>
                                    <span className="mt-3 text-xs font-medium">
                                        {categoryLabel(a.category)}
                                    </span>
                                    {a.summary && (
                                        <span className="mt-1 line-clamp-3 text-sm text-muted-foreground">
                                            {a.summary}
                                        </span>
                                    )}
                                    <span className="mt-auto pt-3 text-xs text-muted-foreground">
                                        Penjelas: {providerLabel(a.provider)}
                                    </span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                )}
                <Pagination page={anomalies} />
            </div>
        </>
    );
}

AnomalyIndex.layout = {
    breadcrumbs: [{ title: 'Anomali', href: anomaliesRoute.index() }],
};

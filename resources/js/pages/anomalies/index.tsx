import { Head, Link } from '@inertiajs/react';
import { ArrowRight, Download } from 'lucide-react';
import { categoryLabel, providerLabel } from '@/components/category-label';
import { Delta } from '@/components/delta';
import { EmptyState } from '@/components/empty-state';
import { filterQuery, MetricFilters } from '@/components/metric-filters';
import type { MetricFilterValues } from '@/components/metric-filters';
import { PageHeader } from '@/components/page-header';
import { Pagination } from '@/components/pagination';
import { Panel } from '@/components/panel';
import { Button } from '@/components/ui/button';
import { formatDate, formatRupiah } from '@/lib/format';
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
            <div className="flex w-full flex-col gap-5 p-4 sm:gap-6 sm:p-6">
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
                    <Panel>
                        <EmptyState title="Tidak ada anomali untuk filter ini">
                            Belum ada harga yang melewati kedua batas pada
                            rentang ini.
                        </EmptyState>
                    </Panel>
                ) : (
                    <ul className="grid gap-4 md:grid-cols-2">
                        {anomalies.data.map((a) => (
                            <li key={a.id}>
                                <Link
                                    href={anomaliesRoute.show(a.id)}
                                    className="group flex h-full flex-col rounded-xl border bg-card p-4 transition-colors hover:border-foreground/25 hover:bg-accent/60 sm:p-5"
                                >
                                    <span className="flex items-start justify-between gap-4">
                                        <span className="min-w-0">
                                            <span className="block text-[17px] leading-snug font-semibold tracking-[-0.01em]">
                                                {a.commodity}
                                            </span>
                                            <span className="mt-0.5 block text-[13px] text-muted-foreground">
                                                {a.region} ·{' '}
                                                {formatDate(a.date)}
                                            </span>
                                        </span>
                                        <span className="flex shrink-0 flex-col items-end gap-1.5">
                                            <Delta
                                                value={a.wow}
                                                className="px-2 py-1 text-[13px]"
                                            />
                                            <span className="text-[13px] text-muted-foreground">
                                                {formatRupiah(a.price)}
                                            </span>
                                        </span>
                                    </span>
                                    <span className="mt-4 block text-xs font-medium text-olive">
                                        {categoryLabel(a.category)}
                                    </span>
                                    {a.summary ? (
                                        <span className="mt-1 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                                            {a.summary}
                                        </span>
                                    ) : (
                                        <span className="mt-1 text-sm text-muted-foreground italic">
                                            Belum ada penjelasan.
                                        </span>
                                    )}
                                    <span className="mt-auto flex items-center justify-between gap-3 pt-4 text-xs text-muted-foreground">
                                        <span>
                                            Penjelas:{' '}
                                            {providerLabel(a.provider)}
                                        </span>
                                        <span className="inline-flex items-center gap-1 font-medium text-foreground">
                                            Lihat analisis
                                            <ArrowRight
                                                className="size-3.5 transition-transform group-hover:translate-x-0.5"
                                                aria-hidden="true"
                                            />
                                        </span>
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

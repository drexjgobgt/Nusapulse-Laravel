import { Form, Head, router } from '@inertiajs/react';
import { useEffect } from 'react';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { Pagination } from '@/components/pagination';
import { Panel } from '@/components/panel';
import { StatusPill } from '@/components/status-pill';
import { Button } from '@/components/ui/button';
import { formatDate, formatDateTime, formatNumber } from '@/lib/format';
import admin from '@/routes/admin';
import type { Paginated } from '@/types';

type Run = {
    id: number;
    source: string;
    domain: string;
    status: string;
    rows_fetched: number;
    rows_valid: number;
    rows_quarantined: number;
    latest_date: string | null;
    error: string | null;
    started_at: string;
    duration_ms: number | null;
    trigger: string;
};

export default function Runs({
    sources,
    running,
    runs,
}: {
    sources: { key: string; label: string; domain: string }[];
    running: string[];
    runs: Paginated<Run>;
}) {
    // While a run is in progress, refresh the list every 5 seconds.
    useEffect(() => {
        if (running.length === 0) {
            return;
        }
        const timer = window.setInterval(
            () => router.reload({ only: ['runs', 'running'] }),
            5000,
        );
        return () => window.clearInterval(timer);
    }, [running.length]);

    return (
        <>
            <Head title="Pipeline" />
            <div className="flex flex-col gap-6 p-4 sm:p-6">
                <PageHeader
                    title="Pipeline"
                    description="Jadwal otomatis berjalan setiap hari pukul 06.30 WIB (perlu php artisan schedule:work). Tombol di bawah memasukkan satu sumber ke antrean (perlu queue worker)."
                />

                <Panel title="Jalankan sekarang">
                    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                        {sources.map((s) => {
                            const busy = running.includes(s.key);
                            return (
                                <li
                                    key={s.key}
                                    className="flex items-center justify-between gap-3 rounded-lg border p-3"
                                >
                                    <span className="min-w-0">
                                        <span className="block text-sm font-medium">
                                            {s.label}
                                        </span>
                                        <span className="block text-xs text-muted-foreground">
                                            {s.domain === 'harga'
                                                ? 'Harga'
                                                : 'Cuaca'}{' '}
                                            · {s.key}
                                        </span>
                                    </span>
                                    <Form
                                        {...admin.runs.store.form()}
                                        options={{ preserveScroll: true }}
                                    >
                                        {({ processing }) => (
                                            <>
                                                <input
                                                    type="hidden"
                                                    name="source"
                                                    value={s.key}
                                                />
                                                <Button
                                                    type="submit"
                                                    variant="outline"
                                                    size="sm"
                                                    disabled={
                                                        processing || busy
                                                    }
                                                >
                                                    {busy
                                                        ? 'Berjalan'
                                                        : 'Tarik'}
                                                    <span className="sr-only">
                                                        {' '}
                                                        {s.label}
                                                    </span>
                                                </Button>
                                            </>
                                        )}
                                    </Form>
                                </li>
                            );
                        })}
                    </ul>
                </Panel>

                <Panel
                    title="Riwayat"
                    description="Satu baris per sumber per percobaan."
                >
                    {runs.data.length === 0 ? (
                        <EmptyState title="Belum ada riwayat">
                            Jalankan satu sumber di atas, atau{' '}
                            <code className="rounded bg-muted px-1">
                                php artisan nusapulse:ingest
                            </code>
                            .
                        </EmptyState>
                    ) : (
                        <div
                            className="overflow-x-auto"
                            tabIndex={0}
                            role="region"
                            aria-label="Tabel, bisa digeser ke samping"
                        >
                            <table className="w-full min-w-[760px] text-sm">
                                <caption className="sr-only">
                                    Riwayat pipeline
                                </caption>
                                <thead>
                                    <tr className="border-b text-left text-xs text-muted-foreground">
                                        <th
                                            scope="col"
                                            className="py-2 pr-3 font-normal"
                                        >
                                            Mulai
                                        </th>
                                        <th
                                            scope="col"
                                            className="py-2 pr-3 font-normal"
                                        >
                                            Sumber
                                        </th>
                                        <th
                                            scope="col"
                                            className="py-2 pr-3 font-normal"
                                        >
                                            Status
                                        </th>
                                        <th
                                            scope="col"
                                            className="py-2 pr-3 text-right font-normal"
                                        >
                                            Diambil
                                        </th>
                                        <th
                                            scope="col"
                                            className="py-2 pr-3 text-right font-normal"
                                        >
                                            Valid
                                        </th>
                                        <th
                                            scope="col"
                                            className="py-2 pr-3 text-right font-normal"
                                        >
                                            Karantina
                                        </th>
                                        <th
                                            scope="col"
                                            className="py-2 pr-3 font-normal"
                                        >
                                            Data terbaru
                                        </th>
                                        <th
                                            scope="col"
                                            className="py-2 pr-3 text-right font-normal"
                                        >
                                            Durasi
                                        </th>
                                        <th
                                            scope="col"
                                            className="py-2 font-normal"
                                        >
                                            Oleh
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {runs.data.map((r) => (
                                        <tr
                                            key={r.id}
                                            className="border-b align-top last:border-0"
                                        >
                                            <td className="py-2.5 pr-3 whitespace-nowrap">
                                                {formatDateTime(r.started_at)}
                                            </td>
                                            <td className="py-2.5 pr-3 font-medium">
                                                {r.source}
                                            </td>
                                            <td className="py-2.5 pr-3">
                                                <StatusPill status={r.status} />
                                                {r.error && (
                                                    <span className="mt-1 block max-w-64 text-xs text-muted-foreground">
                                                        {r.error}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="py-2.5 pr-3 text-right">
                                                {formatNumber(r.rows_fetched)}
                                            </td>
                                            <td className="py-2.5 pr-3 text-right">
                                                {formatNumber(r.rows_valid)}
                                            </td>
                                            <td className="py-2.5 pr-3 text-right">
                                                {formatNumber(
                                                    r.rows_quarantined,
                                                )}
                                            </td>
                                            <td className="py-2.5 pr-3">
                                                {formatDate(r.latest_date)}
                                            </td>
                                            <td className="py-2.5 pr-3 text-right">
                                                {r.duration_ms === null
                                                    ? '-'
                                                    : `${(r.duration_ms / 1000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} dtk`}
                                            </td>
                                            <td className="py-2.5 text-xs text-muted-foreground">
                                                {r.trigger}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                    <Pagination page={runs} />
                </Panel>
            </div>
        </>
    );
}

Runs.layout = {
    breadcrumbs: [{ title: 'Pipeline', href: admin.runs.index() }],
};

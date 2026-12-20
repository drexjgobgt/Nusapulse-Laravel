import { Form, Head, Link } from '@inertiajs/react';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { Pagination } from '@/components/pagination';
import { Panel } from '@/components/panel';
import { StatusPill } from '@/components/status-pill';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import admin from '@/routes/admin';
import type { Paginated } from '@/types';

type Record = {
    id: number;
    domain: string;
    source: string;
    rules: string[];
    payload: { [key: string]: unknown };
    created_at: string;
    reviewer: string | null;
    reviewed_at: string | null;
    note: string | null;
};

// What each rule means and what the admin can do about it.
const RULES: { [rule: string]: string } = {
    UNMAPPED_REGION:
        'Nama wilayah tidak dikenal. Tambahkan alias, lalu proses ulang.',
    UNKNOWN_COMMODITY:
        'Nama komoditas tidak ada di daftar. Tambahkan komoditas atau tolak.',
    UNIT_MISMATCH:
        'Satuan sumber berbeda dari katalog. Satuan tidak dikonversi otomatis.',
    PRICE_OUT_OF_RANGE: 'Harga di luar Rp1.000 sampai Rp500.000.',
    BAD_DATE: 'Tanggal tidak valid.',
    RAINFALL_OUT_OF_RANGE: 'Curah hujan negatif atau di atas 500 mm.',
    TEMPERATURE_OUT_OF_RANGE: 'Suhu di luar 10 sampai 45 °C.',
    HUMIDITY_OUT_OF_RANGE: 'Kelembapan di luar 0 sampai 100%.',
};

const TABS = [
    ['pending', 'Menunggu'],
    ['reprocessed', 'Diproses ulang'],
    ['rejected', 'Ditolak'],
] as const;

export default function Quarantine({
    status,
    counts,
    records,
}: {
    status: string;
    counts: { [status: string]: number };
    records: Paginated<Record>;
}) {
    return (
        <>
            <Head title="Karantina" />
            <div className="flex flex-col gap-6 p-4 sm:p-6">
                <PageHeader
                    title="Karantina data"
                    description="Baris yang gagal validasi disimpan di sini, tidak dibuang. Proses ulang memvalidasi lagi dengan data master terbaru dan tidak pernah melewati aturan."
                />

                <nav
                    aria-label="Status karantina"
                    className="flex flex-wrap gap-2"
                >
                    {TABS.map(([key, label]) => (
                        <Link
                            key={key}
                            href={admin.quarantine.index({
                                query: { status: key },
                            })}
                            aria-current={status === key ? 'page' : undefined}
                            className={cn(
                                'inline-flex min-h-10 items-center rounded-lg border px-3 text-sm',
                                status === key
                                    ? 'bg-primary text-primary-foreground'
                                    : 'bg-card hover:bg-accent',
                            )}
                        >
                            {label} ({counts[key] ?? 0})
                        </Link>
                    ))}
                </nav>

                {records.data.length === 0 ? (
                    <EmptyState title="Tidak ada baris di sini">
                        {status === 'pending'
                            ? 'Semua data terakhir lolos validasi.'
                            : 'Belum ada baris dengan status ini.'}
                    </EmptyState>
                ) : (
                    <div className="grid gap-3">
                        {records.data.map((r) => (
                            <Panel
                                key={r.id}
                                title={`${r.source} · ${r.domain}`}
                                description={`Masuk ${formatDateTime(r.created_at)}`}
                                actions={<StatusPill status={status} />}
                            >
                                <ul className="space-y-1 text-sm">
                                    {r.rules.map((rule) => (
                                        <li key={rule}>
                                            <code className="rounded bg-muted px-1 text-xs">
                                                {rule}
                                            </code>{' '}
                                            <span className="text-muted-foreground">
                                                {RULES[rule] ?? ''}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                                <details className="mt-3 text-sm">
                                    <summary className="min-h-10 py-2">
                                        Lihat data mentah
                                    </summary>
                                    <pre className="mt-2 overflow-x-auto rounded-md bg-muted p-3 text-xs">
                                        {JSON.stringify(r.payload, null, 2)}
                                    </pre>
                                </details>
                                {status === 'pending' ? (
                                    <div className="mt-4 flex flex-wrap items-end gap-3">
                                        <Form
                                            {...admin.quarantine.reprocess.form(
                                                r.id,
                                            )}
                                            options={{ preserveScroll: true }}
                                        >
                                            {({ processing }) => (
                                                <Button
                                                    type="submit"
                                                    disabled={processing}
                                                >
                                                    Proses ulang
                                                </Button>
                                            )}
                                        </Form>
                                        <Form
                                            {...admin.quarantine.reject.form(
                                                r.id,
                                            )}
                                            options={{ preserveScroll: true }}
                                            className="flex flex-wrap items-end gap-2"
                                        >
                                            {({ processing }) => (
                                                <>
                                                    <label className="grid gap-1 text-xs text-muted-foreground">
                                                        Catatan penolakan
                                                        (opsional)
                                                        <Input
                                                            name="note"
                                                            maxLength={255}
                                                            className="h-10 w-64 max-w-full"
                                                        />
                                                    </label>
                                                    <Button
                                                        type="submit"
                                                        variant="outline"
                                                        disabled={processing}
                                                    >
                                                        Tolak
                                                    </Button>
                                                </>
                                            )}
                                        </Form>
                                    </div>
                                ) : (
                                    <p className="mt-3 text-xs text-muted-foreground">
                                        {r.reviewer ?? 'Sistem'},{' '}
                                        {formatDateTime(r.reviewed_at)}
                                        {r.note ? `: ${r.note}` : ''}
                                    </p>
                                )}
                            </Panel>
                        ))}
                    </div>
                )}
                <Pagination page={records} />
            </div>
        </>
    );
}

Quarantine.layout = {
    breadcrumbs: [{ title: 'Karantina', href: admin.quarantine.index() }],
};

import { cn } from '@/lib/utils';

const LABELS: Record<string, string> = {
    ok: 'OK',
    partial: 'Sebagian',
    empty: 'Kosong',
    never: 'Belum dicoba',
    failed: 'Gagal',
    running: 'Berjalan',
    pending: 'Menunggu',
    reprocessed: 'Diproses ulang',
    rejected: 'Ditolak',
};

/** Pill shape is reserved for status. Solid ink marks the state that needs attention. */
export function StatusPill({ status }: { status: string }) {
    const urgent = status === 'failed';
    const quiet = status === 'ok' || status === 'reprocessed';

    return (
        <span
            className={cn(
                'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
                urgent && 'bg-primary text-primary-foreground',
                quiet && 'bg-olive-soft text-foreground',
                !urgent && !quiet && 'border text-foreground',
            )}
        >
            {LABELS[status] ?? status}
        </span>
    );
}

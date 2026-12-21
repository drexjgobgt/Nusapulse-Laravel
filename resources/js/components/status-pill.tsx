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
    waspada: 'Waspada',
    perhatian: 'Perhatian',
    normal: 'Normal',
    nodata: 'Belum ada data',
};

const TONES: Record<string, { badge: string; dot: string }> = {
    waspada: { badge: 'bg-up-soft text-up', dot: 'bg-up' },
    perhatian: { badge: 'bg-warning-soft text-warning', dot: 'bg-warning' },
    normal: { badge: 'bg-olive-soft text-foreground', dot: 'bg-olive' },
    nodata: {
        badge: 'border text-muted-foreground',
        dot: 'bg-muted-foreground',
    },
};

/** Pill shape is reserved for status. Solid ink marks the state that needs attention. */
export function StatusPill({ status }: { status: string }) {
    const urgent = status === 'failed' || status === 'rejected';
    const quiet = status === 'ok' || status === 'reprocessed';
    const tone = TONES[status];

    return (
        <span
            className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
                tone?.badge,
                !tone && urgent && 'bg-primary text-primary-foreground',
                !tone && quiet && 'bg-olive-soft text-foreground',
                !tone && !urgent && !quiet && 'border text-muted-foreground',
            )}
        >
            <span
                aria-hidden="true"
                className={cn(
                    'size-1.5 rounded-full',
                    tone?.dot,
                    !tone && quiet && 'bg-olive',
                    !tone && urgent && 'bg-primary-foreground',
                    !tone && !urgent && !quiet && 'bg-muted-foreground',
                )}
            />
            {LABELS[status] ?? status}
        </span>
    );
}

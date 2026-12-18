import { Link } from '@inertiajs/react';
import { formatDate } from '@/lib/format';
import { sources } from '@/routes';
import type { Freshness } from '@/types';

/** Says plainly when the numbers are sample data or out of date. */
export function FreshnessNotice({ freshness }: { freshness: Freshness }) {
    if (!freshness.latest) {
        return (
            <div
                role="status"
                className="rounded-lg border bg-card p-4 text-sm"
            >
                Belum ada data harga. Admin bisa menarik data dari halaman
                Pipeline, atau jalankan{' '}
                <code className="rounded bg-muted px-1">
                    php artisan nusapulse:ingest
                </code>
                .
            </div>
        );
    }

    if (freshness.sample) {
        return (
            <div
                role="status"
                className="rounded-lg border border-foreground/30 bg-card p-4 text-sm"
            >
                <strong className="font-semibold">Data contoh.</strong> Angka di
                halaman ini dibuat offline (sumber SEED) untuk demo, bukan harga
                pasar. Data contoh otomatis diganti begitu harga live dari PIHPS
                masuk.
            </div>
        );
    }

    if (freshness.stale) {
        return (
            <div
                role="status"
                className="rounded-lg border border-foreground/30 bg-card p-4 text-sm"
            >
                Harga terakhir tanggal {formatDate(freshness.latest)} (
                {freshness.days_old} hari lalu). Cek status sumber di{' '}
                <Link href={sources()} className="underline underline-offset-4">
                    Sumber data
                </Link>
                .
            </div>
        );
    }

    return null;
}

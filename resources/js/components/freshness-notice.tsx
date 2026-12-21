import { Link } from '@inertiajs/react';
import { Clock } from 'lucide-react';
import { formatDate } from '@/lib/format';
import { sources } from '@/routes';
import type { Freshness } from '@/types';

const boxClass =
    'flex items-start gap-3 rounded-lg border bg-card p-4 text-sm leading-relaxed';

/** Says plainly when the numbers are sample data or out of date. Fresh data needs no banner. */
export function FreshnessNotice({ freshness }: { freshness: Freshness }) {
    if (!freshness.latest) {
        return (
            <div role="status" className={boxClass}>
                <Clock
                    className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                />
                <span>
                    Belum ada data harga. Admin bisa menarik data dari halaman
                    Pipeline, atau jalankan{' '}
                    <code className="rounded bg-muted px-1 font-mono text-[13px]">
                        php artisan nusapulse:ingest
                    </code>
                    .
                </span>
            </div>
        );
    }

    if (freshness.sample) {
        return (
            <div
                role="status"
                className="flex items-start gap-3 rounded-lg border border-foreground/25 bg-olive-soft p-4 text-sm leading-relaxed"
            >
                <Clock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>
                    <strong className="font-semibold">Data contoh.</strong>{' '}
                    Angka di halaman ini dibuat offline (sumber SEED) untuk
                    demo, bukan harga pasar. Data contoh otomatis diganti begitu
                    harga live dari PIHPS masuk.
                </span>
            </div>
        );
    }

    if (freshness.stale) {
        return (
            <div
                role="status"
                className="flex items-start gap-3 rounded-lg border border-up/40 bg-up-soft p-4 text-sm leading-relaxed"
            >
                <Clock
                    className="mt-0.5 size-4 shrink-0 text-up"
                    aria-hidden="true"
                />
                <span>
                    Harga terakhir tanggal {formatDate(freshness.latest)} (
                    {freshness.days_old} hari lalu). Cek status sumber di{' '}
                    <Link
                        href={sources()}
                        className="font-medium underline underline-offset-4"
                    >
                        Sumber data
                    </Link>
                    .
                </span>
            </div>
        );
    }

    return null;
}

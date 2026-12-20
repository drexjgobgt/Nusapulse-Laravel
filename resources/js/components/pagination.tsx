import { Link } from '@inertiajs/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Paginated } from '@/types';

const linkClass =
    'inline-flex min-h-10 items-center gap-1 rounded-lg border bg-card px-3 text-sm font-medium transition-colors hover:bg-accent';
const disabledClass =
    'inline-flex min-h-10 items-center gap-1 rounded-lg border px-3 text-sm text-muted-foreground/60';

export function Pagination({ page }: { page: Paginated<unknown> }) {
    if (page.total === 0) {
        return null;
    }

    return (
        <nav
            aria-label="Halaman"
            className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-sm text-muted-foreground"
        >
            <span className="tabular-nums">
                {page.from}–{page.to} dari {page.total.toLocaleString('id-ID')}
            </span>
            <div className="flex gap-2">
                {page.prev_page_url ? (
                    <Link
                        href={page.prev_page_url}
                        preserveScroll
                        className={linkClass}
                    >
                        <ChevronLeft className="size-4" aria-hidden="true" />
                        Sebelumnya
                    </Link>
                ) : (
                    <span aria-disabled="true" className={disabledClass}>
                        <ChevronLeft className="size-4" aria-hidden="true" />
                        Sebelumnya
                    </span>
                )}
                {page.next_page_url ? (
                    <Link
                        href={page.next_page_url}
                        preserveScroll
                        className={linkClass}
                    >
                        Berikutnya
                        <ChevronRight className="size-4" aria-hidden="true" />
                    </Link>
                ) : (
                    <span aria-disabled="true" className={disabledClass}>
                        Berikutnya
                        <ChevronRight className="size-4" aria-hidden="true" />
                    </span>
                )}
            </div>
        </nav>
    );
}

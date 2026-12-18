import { Link } from '@inertiajs/react';
import type { Paginated } from '@/types';

const linkClass =
    'inline-flex min-h-10 items-center rounded-md border bg-card px-3 text-sm hover:bg-accent';

export function Pagination({ page }: { page: Paginated<unknown> }) {
    if (page.total === 0) {
        return null;
    }

    return (
        <nav
            aria-label="Halaman"
            className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground"
        >
            <span>
                {page.from}–{page.to} dari {page.total.toLocaleString('id-ID')}
            </span>
            <div className="flex gap-2">
                {page.prev_page_url ? (
                    <Link
                        href={page.prev_page_url}
                        preserveScroll
                        className={linkClass}
                    >
                        Sebelumnya
                    </Link>
                ) : (
                    <span
                        aria-disabled="true"
                        className={`${linkClass} opacity-50`}
                    >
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
                    </Link>
                ) : (
                    <span
                        aria-disabled="true"
                        className={`${linkClass} opacity-50`}
                    >
                        Berikutnya
                    </span>
                )}
            </div>
        </nav>
    );
}

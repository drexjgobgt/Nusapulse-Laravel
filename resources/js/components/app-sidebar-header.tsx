import { Link, usePage } from '@inertiajs/react';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { ThemeToggle } from '@/components/theme-toggle';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { sources } from '@/routes';
import type { BreadcrumbItem as BreadcrumbItemType } from '@/types';

export function AppSidebarHeader({
    breadcrumbs = [],
}: {
    breadcrumbs?: BreadcrumbItemType[];
}) {
    return (
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-background px-3 transition-[width,height] ease-linear sm:px-5">
            <div className="flex min-w-0 items-center gap-1.5">
                <SidebarTrigger className="-ml-1 size-9" />
                <span
                    aria-hidden="true"
                    className="mx-1 hidden h-4 w-px bg-border sm:block"
                />
                <div className="min-w-0 truncate [&_ol]:text-[13px]">
                    <Breadcrumbs breadcrumbs={breadcrumbs} />
                </div>
            </div>
            <div className="ml-auto flex shrink-0 items-center gap-0.5">
                <FreshnessChip />
                <ThemeToggle />
            </div>
        </header>
    );
}

/** Uses the same figures as the page bodies, so the reader can trust the date at a glance. */
function FreshnessChip() {
    const { freshness } = usePage().props;
    const stale = !freshness.latest || freshness.stale;

    return (
        <Link
            href={sources()}
            title="Lihat status sumber data"
            className="hidden h-9 items-center gap-2 rounded-lg px-2.5 text-[13px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground sm:inline-flex"
        >
            <span
                aria-hidden="true"
                className={cn(
                    'size-2 rounded-full',
                    stale
                        ? 'bg-up'
                        : freshness.sample
                          ? 'bg-muted-foreground'
                          : 'bg-olive',
                )}
            />
            {!freshness.latest
                ? 'Belum ada data'
                : freshness.sample
                  ? 'Data contoh'
                  : `Data s.d. ${formatDate(freshness.latest)}`}
        </Link>
    );
}

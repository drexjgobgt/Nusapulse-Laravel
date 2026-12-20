import { ChevronDown } from 'lucide-react';
import type { SelectHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

/** Native select: keyboard and screen-reader behavior come from the browser. */
export function NativeSelect({
    className,
    children,
    ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
    return (
        <div className={cn('relative w-full min-w-0', className)}>
            <select
                className="h-11 w-full min-w-0 appearance-none rounded-lg border border-input bg-card pr-9 pl-3 text-base text-foreground transition-colors hover:border-ring/60 disabled:cursor-not-allowed disabled:opacity-60 sm:h-10 sm:text-sm"
                {...props}
            >
                {children}
            </select>
            <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
        </div>
    );
}

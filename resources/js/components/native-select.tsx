import type { SelectHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

/** Native select: keyboard and screen-reader behavior come from the browser. */
export function NativeSelect({
    className,
    children,
    ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
    return (
        <select
            className={cn(
                'h-10 w-full min-w-0 rounded-md border border-input bg-card px-3 text-sm text-foreground shadow-xs disabled:cursor-not-allowed disabled:opacity-60',
                className,
            )}
            {...props}
        >
            {children}
        </select>
    );
}

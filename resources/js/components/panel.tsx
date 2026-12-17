import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function Panel({
    title,
    description,
    actions,
    className,
    children,
}: {
    title?: string;
    description?: ReactNode;
    actions?: ReactNode;
    className?: string;
    children: ReactNode;
}) {
    return (
        <section
            className={cn(
                'min-w-0 rounded-xl border bg-card p-4 text-card-foreground sm:p-5',
                className,
            )}
        >
            {(title || actions) && (
                <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                        {title && (
                            <h2 className="text-sm font-semibold">{title}</h2>
                        )}
                        {description && (
                            <p className="mt-1 text-xs text-muted-foreground">
                                {description}
                            </p>
                        )}
                    </div>
                    {actions}
                </div>
            )}
            {children}
        </section>
    );
}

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
                <div className="mb-5 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                    <div className="min-w-0">
                        {title && (
                            <h2 className="text-[15px] leading-snug font-semibold tracking-[-0.01em]">
                                {title}
                            </h2>
                        )}
                        {description && (
                            <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-muted-foreground">
                                {description}
                            </p>
                        )}
                    </div>
                    {actions && <div className="shrink-0">{actions}</div>}
                </div>
            )}
            {children}
        </section>
    );
}

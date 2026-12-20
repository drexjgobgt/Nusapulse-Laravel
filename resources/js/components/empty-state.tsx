import type { ReactNode } from 'react';

export function EmptyState({
    title,
    children,
}: {
    title: string;
    children?: ReactNode;
}) {
    return (
        <div className="flex min-h-36 flex-col items-center justify-center rounded-lg border border-dashed px-6 py-8 text-center">
            <h3 className="text-[15px] font-medium">{title}</h3>
            {children && (
                <div className="mt-1.5 max-w-md text-sm leading-relaxed text-muted-foreground">
                    {children}
                </div>
            )}
        </div>
    );
}

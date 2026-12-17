import type { ReactNode } from 'react';

export function EmptyState({
    title,
    children,
}: {
    title: string;
    children?: ReactNode;
}) {
    return (
        <div className="flex min-h-48 flex-col items-center justify-center rounded-lg border border-dashed px-6 py-10 text-center">
            <h3 className="text-base font-medium">{title}</h3>
            {children && (
                <div className="mt-2 max-w-md text-sm text-muted-foreground">
                    {children}
                </div>
            )}
        </div>
    );
}

import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { formatPct } from '@/lib/format';
import { cn } from '@/lib/utils';

/**
 * Price change in one consistent shape: a rise is the alarming direction (warm red),
 * a fall is calm (olive), flat is quiet. `compact` drops the chip for dense tables.
 */
export function Delta({
    value,
    label = 'sepekan',
    compact = false,
    className,
}: {
    value: number | null | undefined;
    label?: string;
    compact?: boolean;
    className?: string;
}) {
    if (value === null || value === undefined) {
        return (
            <span className={cn('text-muted-foreground', className)}>-</span>
        );
    }

    const up = value > 0.05;
    const down = value < -0.05;
    const Icon = up ? ArrowUpRight : down ? ArrowDownRight : Minus;

    return (
        <span
            className={cn(
                'inline-flex items-center gap-0.5 font-medium whitespace-nowrap tabular-nums',
                compact ? 'text-[13px]' : 'rounded-full px-1.5 py-0.5 text-xs',
                up && (compact ? 'text-up' : 'bg-up-soft text-up'),
                down && (compact ? 'text-down' : 'bg-down-soft text-down'),
                !up &&
                    !down &&
                    (compact
                        ? 'text-muted-foreground'
                        : 'bg-muted text-muted-foreground'),
                className,
            )}
        >
            <Icon className="size-3.5 shrink-0" aria-hidden="true" />
            {formatPct(value)}
            <span className="sr-only">
                {up ? 'naik' : down ? 'turun' : 'tetap'} {label}
            </span>
        </span>
    );
}

import type { InputHTMLAttributes } from 'react';
import InputError from '@/components/input-error';
import { Input } from '@/components/ui/input';

/** Labelled input with its validation message underneath. */
export function Field({
    label,
    name,
    error,
    hint,
    idPrefix,
    ...props
}: InputHTMLAttributes<HTMLInputElement> & {
    label: string;
    name: string;
    error?: string;
    hint?: string;
    idPrefix: string;
}) {
    const id = `${idPrefix}-${name}`;

    return (
        <div className="grid gap-1.5">
            <label htmlFor={id} className="text-sm font-medium">
                {label}
            </label>
            <Input
                id={id}
                name={name}
                className="h-10"
                aria-invalid={error ? true : undefined}
                {...props}
            />
            {hint && (
                <span className="text-xs text-muted-foreground">{hint}</span>
            )}
            <InputError message={error} />
        </div>
    );
}

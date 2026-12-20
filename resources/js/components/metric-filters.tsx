import { Link, router } from '@inertiajs/react';
import type { FormEvent } from 'react';
import { NativeSelect } from '@/components/native-select';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { Option } from '@/types';

export type MetricFilterValues = {
    commodity: number | null;
    region: number | null;
    from: string | null;
    to: string | null;
};

export function MetricFilters({
    action,
    filters,
    commodities,
    regions,
}: {
    action: string;
    filters: MetricFilterValues;
    commodities: Option[];
    regions: Option[];
}) {
    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const data = Object.fromEntries(
            [...new FormData(event.currentTarget).entries()].filter(
                ([, v]) => v !== '',
            ),
        );
        router.get(action, data, { preserveScroll: true });
    };

    return (
        <form
            onSubmit={submit}
            aria-label="Filter data"
            className="grid grid-cols-2 gap-x-3 gap-y-3 sm:grid-cols-2 lg:grid-cols-[2fr_2fr_1fr_1fr_auto]"
        >
            <label className="col-span-2 grid gap-1.5 text-xs font-medium text-muted-foreground sm:col-span-1">
                Komoditas
                <NativeSelect
                    name="commodity"
                    defaultValue={filters.commodity ?? ''}
                >
                    <option value="">Semua komoditas</option>
                    {commodities.map((c) => (
                        <option key={c.id} value={c.id}>
                            {c.name}
                        </option>
                    ))}
                </NativeSelect>
            </label>
            <label className="col-span-2 grid gap-1.5 text-xs font-medium text-muted-foreground sm:col-span-1">
                Wilayah
                <NativeSelect name="region" defaultValue={filters.region ?? ''}>
                    <option value="">Semua wilayah</option>
                    {regions.map((r) => (
                        <option key={r.id} value={r.id}>
                            {r.name}
                        </option>
                    ))}
                </NativeSelect>
            </label>
            <label className="col-span-2 grid gap-1.5 text-xs font-medium text-muted-foreground sm:col-span-1">
                Dari tanggal
                <Input
                    type="date"
                    name="from"
                    defaultValue={filters.from ?? ''}
                />
            </label>
            <label className="col-span-2 grid gap-1.5 text-xs font-medium text-muted-foreground sm:col-span-1">
                Sampai tanggal
                <Input
                    type="date"
                    name="to"
                    defaultValue={filters.to ?? ''}
                />
            </label>
            <div className="col-span-2 flex items-end gap-2 sm:col-span-2 lg:col-span-1">
                <Button type="submit" className="flex-1 lg:flex-none">
                    Terapkan
                </Button>
                <Button
                    asChild
                    variant="outline"
                    className="flex-1 lg:flex-none"
                >
                    <Link href={action}>Atur ulang</Link>
                </Button>
            </div>
        </form>
    );
}

/** Query string for the export link, so the file matches what is on screen. */
export function filterQuery(filters: MetricFilterValues): string {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
        if (v !== null && v !== '' && k !== 'anomaly') {
            params.set(k, String(v));
        }
    });
    const query = params.toString();
    return query ? `?${query}` : '';
}

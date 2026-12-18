const rupiah = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 1,
    minimumFractionDigits: 1,
});
const dateFmt = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
});
const dateTimeFmt = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
});

export function formatRupiah(value: number | null | undefined): string {
    return value === null || value === undefined
        ? '-'
        : `Rp ${rupiah.format(value)}`;
}

export function formatNumber(value: number | null | undefined): string {
    return value === null || value === undefined ? '-' : rupiah.format(value);
}

export function formatPct(
    value: number | null | undefined,
    signed = true,
): string {
    if (value === null || value === undefined) {
        return '-';
    }
    const sign = signed && value > 0 ? '+' : '';
    return `${sign}${decimal.format(value)}%`;
}

/** Dates from the server are plain YYYY-MM-DD; format them without a timezone shift. */
export function formatDate(value: string | null | undefined): string {
    return value
        ? dateFmt.format(new Date(`${value.slice(0, 10)}T00:00:00Z`))
        : '-';
}

export function formatDateTime(value: string | null | undefined): string {
    return value ? `${dateTimeFmt.format(new Date(value))} WIB` : '-';
}

export function shortDate(value: string): string {
    const [, m, d] = value.split('-');
    return `${Number(d)}/${Number(m)}`;
}

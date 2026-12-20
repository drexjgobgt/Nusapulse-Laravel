import { Head, router } from '@inertiajs/react';
import type { FormEvent } from 'react';
import { useState } from 'react';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { Panel } from '@/components/panel';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { formatDate, formatPct, formatRupiah } from '@/lib/format';
import { ask } from '@/routes';

type Result = {
    title: string;
    interpretation: string[];
    columns: { key: string; label: string }[];
    rows: Record<string, string | number | null>[];
};

// Real questions this data can answer, each mapped to one of the supported intents.
const EXAMPLES = [
    'Harga cabai rawit merah termahal hari ini di mana?',
    'Tren harga bawang merah di Surabaya 60 hari',
    'Anomali harga cabai 30 hari terakhir',
    'Komoditas yang naik paling tinggi minggu ini di Bandung',
];

export default function Ask({
    question,
    gemini,
    result,
}: {
    question: string | null;
    gemini: boolean;
    result: Result | null;
}) {
    const [text, setText] = useState(question ?? '');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const submit = (q: string) => {
        setText(q);
        setError(null);
        router.get(
            ask.url(),
            { q },
            {
                preserveScroll: true,
                onStart: () => setLoading(true),
                onFinish: () => setLoading(false),
                onError: (errors) =>
                    setError(errors.q ?? 'Pertanyaan belum bisa diproses.'),
            },
        );
    };

    const onSubmit = (event: FormEvent) => {
        event.preventDefault();
        if (text.trim().length >= 3) {
            submit(text.trim());
        } else {
            setError('Tulis minimal 3 huruf.');
        }
    };

    const cell = (key: string, value: string | number | null) => {
        if (value === null) return '-';
        if (key === 'price_idr') return formatRupiah(Number(value));
        if (key === 'wow_pct') return formatPct(Number(value));
        if (key === 'observed_on') return formatDate(String(value));
        return String(value);
    };

    return (
        <>
            <Head title="Tanya data" />
            <div className="flex w-full flex-col gap-5 p-4 sm:gap-6 sm:p-6">
                <PageHeader
                    title="Tanya data"
                    description={
                        gemini
                            ? 'Pertanyaan diterjemahkan menjadi pilihan terstruktur (jenis, komoditas, wilayah, rentang), lalu dicek ulang. Model tidak pernah menulis SQL.'
                            : 'Pertanyaan dicocokkan dengan kata kunci lokal. Isi GEMINI_API_KEY di .env untuk pembacaan yang lebih luwes.'
                    }
                />

                <Panel>
                    <form onSubmit={onSubmit} className="space-y-3">
                        <div className="flex items-baseline justify-between gap-3">
                            <label
                                htmlFor="question"
                                className="text-sm font-medium"
                            >
                                Pertanyaan
                            </label>
                            <span className="text-xs text-muted-foreground tabular-nums">
                                {text.length}/500
                            </span>
                        </div>
                        <textarea
                            id="question"
                            value={text}
                            onChange={(e) => setText(e.target.value)}
                            rows={3}
                            maxLength={500}
                            aria-invalid={error ? true : undefined}
                            aria-describedby={
                                error ? 'question-error' : undefined
                            }
                            className="min-h-28 w-full resize-y rounded-lg border border-input bg-card px-3 py-2.5 text-base leading-relaxed transition-[color,box-shadow] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:text-sm"
                            placeholder="Contoh: harga beras medium termurah hari ini"
                        />
                        {error && (
                            <p
                                id="question-error"
                                role="alert"
                                className="text-sm text-destructive"
                            >
                                {error}
                            </p>
                        )}
                        <div className="flex justify-end">
                            <Button
                                type="submit"
                                disabled={loading}
                                className="w-full sm:w-auto"
                            >
                                {loading && <Spinner />}
                                {loading ? 'Mencari' : 'Tanyakan'}
                            </Button>
                        </div>
                    </form>

                    <div className="mt-5 border-t pt-4">
                        <p className="text-xs font-medium text-muted-foreground">
                            Contoh pertanyaan
                        </p>
                        <div className="mt-2.5 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                            {EXAMPLES.map((q) => (
                                <button
                                    key={q}
                                    type="button"
                                    onClick={() => submit(q)}
                                    disabled={loading}
                                    className="w-full rounded-lg border border-input bg-card px-3 py-2 text-left text-[13px] leading-snug transition-colors hover:bg-accent disabled:pointer-events-none disabled:opacity-50 sm:w-auto"
                                >
                                    {q}
                                </button>
                            ))}
                        </div>
                    </div>
                </Panel>

                {result && (
                    <Panel
                        title={result.title}
                        description={result.interpretation.join(' · ')}
                    >
                        {result.rows.length === 0 ? (
                            <EmptyState title="Tidak ada data yang cocok">
                                Coba sebut nama komoditas atau kota dengan lebih
                                jelas, misalnya "cabai rawit merah" atau
                                "Makassar".
                            </EmptyState>
                        ) : (
                            <>
                                <div
                                    className="overflow-x-auto rounded-lg border"
                                    tabIndex={0}
                                    role="region"
                                    aria-label="Tabel hasil, bisa digeser ke samping"
                                >
                                    <table className="w-full min-w-[640px] text-sm">
                                        <caption className="sr-only">
                                            {result.title}
                                        </caption>
                                        <thead>
                                            <tr className="border-b bg-muted/50 text-left text-xs text-muted-foreground">
                                                {result.columns.map((c) => (
                                                    <th
                                                        key={c.key}
                                                        scope="col"
                                                        className="px-3 py-2.5 font-medium"
                                                    >
                                                        {c.label}
                                                    </th>
                                                ))}
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {result.rows.map((row, i) => (
                                                <tr
                                                    key={i}
                                                    className="border-b transition-colors last:border-0 hover:bg-accent/40"
                                                >
                                                    {result.columns.map((c) => (
                                                        <td
                                                            key={c.key}
                                                            className="px-3 py-2.5 whitespace-nowrap"
                                                        >
                                                            {cell(
                                                                c.key,
                                                                row[c.key],
                                                            )}
                                                        </td>
                                                    ))}
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                                {result.rows.length === 200 && (
                                    <p className="mt-3 text-xs text-muted-foreground">
                                        Hanya 200 baris pertama yang
                                        ditampilkan.
                                    </p>
                                )}
                            </>
                        )}
                    </Panel>
                )}
            </div>
        </>
    );
}

Ask.layout = {
    breadcrumbs: [{ title: 'Tanya data', href: ask() }],
};

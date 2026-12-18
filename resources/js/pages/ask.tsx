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
            <div className="flex flex-col gap-6 p-4 sm:p-6">
                <PageHeader
                    title="Tanya data"
                    description={
                        gemini
                            ? 'Pertanyaan dibaca oleh Gemini menjadi pilihan terstruktur (jenis, komoditas, wilayah, rentang), lalu dicek ulang. Model tidak pernah menulis SQL.'
                            : 'Pertanyaan dibaca dengan pencocok kata kunci lokal. Isi GEMINI_API_KEY di .env untuk pembacaan yang lebih luwes.'
                    }
                />

                <Panel>
                    <form onSubmit={onSubmit} className="space-y-3">
                        <label
                            htmlFor="question"
                            className="block text-sm font-medium"
                        >
                            Pertanyaan
                        </label>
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
                            className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm"
                            placeholder="Contoh: harga beras medium termurah hari ini"
                        />
                        {error && (
                            <p
                                id="question-error"
                                className="text-sm text-destructive"
                            >
                                {error}
                            </p>
                        )}
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <span className="text-xs text-muted-foreground">
                                {text.length}/500
                            </span>
                            <Button type="submit" disabled={loading}>
                                {loading && <Spinner />}
                                {loading ? 'Mencari' : 'Tanyakan'}
                            </Button>
                        </div>
                    </form>
                    <div className="mt-4 flex flex-wrap gap-2">
                        {EXAMPLES.map((q) => (
                            <button
                                key={q}
                                type="button"
                                onClick={() => submit(q)}
                                className="rounded-md border px-3 py-2 text-left text-xs hover:bg-accent"
                            >
                                {q}
                            </button>
                        ))}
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
                            <div
                                className="overflow-x-auto"
                                tabIndex={0}
                                role="region"
                                aria-label="Tabel, bisa digeser ke samping"
                            >
                                <table className="w-full min-w-[640px] text-sm">
                                    <caption className="sr-only">
                                        {result.title}
                                    </caption>
                                    <thead>
                                        <tr className="border-b text-left text-xs text-muted-foreground">
                                            {result.columns.map((c) => (
                                                <th
                                                    key={c.key}
                                                    scope="col"
                                                    className="py-2 pr-3 font-normal"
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
                                                className="border-b last:border-0"
                                            >
                                                {result.columns.map((c) => (
                                                    <td
                                                        key={c.key}
                                                        className="py-2.5 pr-3 whitespace-nowrap"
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
                                {result.rows.length === 200 && (
                                    <p className="mt-3 text-xs text-muted-foreground">
                                        Hanya 200 baris pertama yang
                                        ditampilkan.
                                    </p>
                                )}
                            </div>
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

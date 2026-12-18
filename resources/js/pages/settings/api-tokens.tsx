import { Form, Head } from '@inertiajs/react';
import { ConfirmDelete } from '@/components/confirm-delete';
import { Field } from '@/components/field';
import Heading from '@/components/heading';
import { Button } from '@/components/ui/button';
import { useClipboard } from '@/hooks/use-clipboard';
import { formatDateTime } from '@/lib/format';
import apiTokens from '@/routes/api-tokens';

type Token = {
    id: number;
    name: string;
    last_used_at: string | null;
    created_at: string;
};

export default function ApiTokens({
    tokens,
    plainToken,
}: {
    tokens: Token[];
    plainToken: string | null;
}) {
    const [copied, copy] = useClipboard();

    return (
        <>
            <Head title="Token API" />
            <h1 className="sr-only">Token API</h1>
            <div className="space-y-6">
                <Heading
                    variant="small"
                    title="Token API"
                    description="Token hanya bisa membaca data harga dan anomali lewat /api/v1. Kirim sebagai header Authorization: Bearer <token>."
                />

                {plainToken && (
                    <div
                        role="status"
                        className="space-y-2 rounded-lg border border-foreground/30 p-4"
                    >
                        <p className="text-sm font-medium">
                            Salin token ini sekarang. Token tidak akan
                            ditampilkan lagi.
                        </p>
                        <code className="block overflow-x-auto rounded bg-muted p-2 text-xs break-all">
                            {plainToken}
                        </code>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => copy(plainToken)}
                        >
                            {copied ? 'Tersalin' : 'Salin token'}
                        </Button>
                    </div>
                )}

                <Form
                    {...apiTokens.store.form()}
                    options={{ preserveScroll: true }}
                    resetOnSuccess
                    className="flex flex-wrap items-end gap-3"
                >
                    {({ processing, errors }) => (
                        <>
                            <div className="min-w-56 flex-1">
                                <Field
                                    idPrefix="token"
                                    label="Nama token"
                                    name="name"
                                    placeholder="Laporan mingguan"
                                    required
                                    maxLength={60}
                                    error={errors.name}
                                />
                            </div>
                            <Button type="submit" disabled={processing}>
                                Buat token
                            </Button>
                        </>
                    )}
                </Form>

                {tokens.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                        Belum ada token.
                    </p>
                ) : (
                    <ul className="divide-y rounded-lg border">
                        {tokens.map((t) => (
                            <li
                                key={t.id}
                                className="flex flex-wrap items-center justify-between gap-3 p-3"
                            >
                                <span className="min-w-0">
                                    <span className="block text-sm font-medium">
                                        {t.name}
                                    </span>
                                    <span className="block text-xs text-muted-foreground">
                                        Dibuat {formatDateTime(t.created_at)}.
                                        Terakhir dipakai{' '}
                                        {t.last_used_at
                                            ? formatDateTime(t.last_used_at)
                                            : 'belum pernah'}
                                        .
                                    </span>
                                </span>
                                <ConfirmDelete
                                    form={apiTokens.destroy.form(t.id)}
                                    label="Cabut"
                                    title={`Cabut token "${t.name}"?`}
                                    description="Aplikasi yang memakai token ini langsung kehilangan akses."
                                />
                            </li>
                        ))}
                    </ul>
                )}

                <div className="space-y-2 text-sm">
                    <h2 className="font-medium">Contoh</h2>
                    <pre className="overflow-x-auto rounded-md bg-muted p-3 text-xs">{`curl -H "Authorization: Bearer <token>" \\
     -H "Accept: application/json" \\
     "${window.location.origin}/api/v1/anomalies?commodity=16"`}</pre>
                    <p className="text-xs text-muted-foreground">
                        Endpoint: /api/v1/prices, /api/v1/anomalies,
                        /api/v1/commodities, /api/v1/regions. Batas 60
                        permintaan per menit.
                    </p>
                </div>
            </div>
        </>
    );
}

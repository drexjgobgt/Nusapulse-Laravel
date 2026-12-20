import { Form, Head, Link } from '@inertiajs/react';
import { useState } from 'react';
import { ConfirmDelete } from '@/components/confirm-delete';
import { EmptyState } from '@/components/empty-state';
import InputError from '@/components/input-error';
import { NativeSelect } from '@/components/native-select';
import { PageHeader } from '@/components/page-header';
import { Panel } from '@/components/panel';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { formatDate, formatDateTime } from '@/lib/format';
import notifications from '@/routes/notifications';
import watchlistRoute from '@/routes/watchlist';
import type { Option } from '@/types';

type Watch = {
    id: number;
    commodity_id: number;
    region_id: number | null;
    commodity: string;
    region: string | null;
    threshold_pct: number;
    direction: 'up' | 'down' | 'both';
    notify_email: boolean;
    last_notified_on: string | null;
    crossing_now: number;
};

type Note = {
    id: string;
    headline: string;
    lines: string[];
    read: boolean;
    created_at: string;
};

const DIRECTIONS = { up: 'naik', down: 'turun', both: 'naik atau turun' };

export default function Watchlist({
    commodities,
    regions,
    watches,
    notifications: notes,
}: {
    commodities: Option[];
    regions: Option[];
    watches: Watch[];
    notifications: Note[];
}) {
    const [editing, setEditing] = useState<Watch | null>(null);
    const unread = notes.filter((n) => !n.read).length;

    return (
        <>
            <Head title="Watchlist" />
            <div className="flex w-full flex-col gap-5 p-4 sm:gap-6 sm:p-6">
                <PageHeader
                    title="Watchlist dan alert"
                    description="Pilih komoditas dan batas perubahan sepekan. Setiap pipeline selesai, alert dikirim sekali per tanggal data ke notifikasi dan email."
                />

                <div className="grid gap-5 xl:grid-cols-[2fr_3fr] xl:gap-6">
                    <Panel title="Tambah pantauan">
                        <WatchForm
                            form={watchlistRoute.store.form()}
                            commodities={commodities}
                            regions={regions}
                            submitLabel="Simpan pantauan"
                            resetOnSuccess
                        />
                    </Panel>

                    <Panel
                        title="Pantauan saya"
                        description={`${watches.length} aturan aktif.`}
                    >
                        {watches.length === 0 ? (
                            <EmptyState title="Belum ada pantauan">
                                Tambahkan komoditas di formulir untuk mulai
                                menerima alert.
                            </EmptyState>
                        ) : (
                            <ul className="divide-y">
                                {watches.map((w) => (
                                    <li
                                        key={w.id}
                                        className="flex flex-wrap items-start justify-between gap-3 py-4 first:pt-0 last:pb-0"
                                    >
                                        <div className="min-w-0">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <p className="font-medium">
                                                    {w.commodity}
                                                </p>
                                                {w.crossing_now > 0 && (
                                                    <span className="inline-flex items-center gap-1.5 rounded-full bg-up-soft px-2 py-0.5 text-xs font-medium text-up">
                                                        <span
                                                            aria-hidden="true"
                                                            className="size-1.5 rounded-full bg-up"
                                                        />
                                                        {w.crossing_now} wilayah
                                                        melewati batas
                                                    </span>
                                                )}
                                            </div>
                                            <p className="mt-1 text-sm text-muted-foreground">
                                                {w.region ?? 'Semua wilayah'} ·{' '}
                                                {DIRECTIONS[w.direction]} ≥
                                                {w.threshold_pct.toLocaleString(
                                                    'id-ID',
                                                )}
                                                % sepekan
                                                {w.notify_email
                                                    ? ' · email aktif'
                                                    : ''}
                                            </p>
                                            <p className="mt-0.5 text-[13px] text-muted-foreground">
                                                {w.crossing_now === 0 &&
                                                    'Belum melewati batas pada data terakhir. '}
                                                Alert terakhir:{' '}
                                                {formatDate(w.last_notified_on)}
                                            </p>
                                        </div>
                                        <div className="flex shrink-0 gap-2">
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => setEditing(w)}
                                            >
                                                Ubah
                                            </Button>
                                            <ConfirmDelete
                                                form={watchlistRoute.destroy.form(
                                                    w.id,
                                                )}
                                                title="Hapus pantauan ini?"
                                                description={`Alert untuk ${w.commodity} tidak akan dikirim lagi.`}
                                            />
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Panel>
                </div>

                <Panel
                    title="Notifikasi"
                    description={
                        unread
                            ? `${unread} belum dibaca.`
                            : 'Semua sudah dibaca.'
                    }
                    actions={
                        unread > 0 && (
                            <Form
                                {...notifications.readAll.form()}
                                options={{ preserveScroll: true }}
                            >
                                {({ processing }) => (
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        type="submit"
                                        disabled={processing}
                                    >
                                        Tandai semua dibaca
                                    </Button>
                                )}
                            </Form>
                        )
                    }
                >
                    {notes.length === 0 ? (
                        <EmptyState title="Belum ada notifikasi">
                            Alert muncul di sini setelah pipeline menemukan
                            perubahan yang melewati batas pantauan.
                        </EmptyState>
                    ) : (
                        <ul className="divide-y">
                            {notes.map((n) => (
                                <li
                                    key={n.id}
                                    className="flex flex-wrap items-start justify-between gap-3 py-4 first:pt-0 last:pb-0"
                                >
                                    <div className="flex min-w-0 items-start gap-2">
                                        <span
                                            aria-hidden="true"
                                            className={`mt-2 size-2 shrink-0 rounded-full ${n.read ? 'bg-transparent' : 'bg-olive'}`}
                                        />
                                        <div className="min-w-0">
                                            <p
                                                className={
                                                    n.read
                                                        ? 'text-sm leading-snug'
                                                        : 'text-sm leading-snug font-semibold'
                                                }
                                            >
                                                {!n.read && (
                                                    <span className="sr-only">
                                                        Belum dibaca:{' '}
                                                    </span>
                                                )}
                                                {n.headline}
                                            </p>
                                            <ul className="mt-1.5 space-y-0.5 text-[13px] leading-relaxed text-muted-foreground">
                                                {n.lines.map((line) => (
                                                    <li key={line}>{line}</li>
                                                ))}
                                            </ul>
                                            <p className="mt-1.5 text-xs text-muted-foreground">
                                                {formatDateTime(n.created_at)}
                                            </p>
                                        </div>
                                    </div>
                                    {!n.read && (
                                        <Link
                                            href={notifications.read.url(n.id)}
                                            method="post"
                                            as="button"
                                            preserveScroll
                                            className="inline-flex min-h-10 items-center rounded-lg border bg-card px-3 text-xs font-medium transition-colors hover:bg-accent"
                                        >
                                            Tandai dibaca
                                        </Link>
                                    )}
                                </li>
                            ))}
                        </ul>
                    )}
                </Panel>
            </div>

            <Dialog
                open={editing !== null}
                onOpenChange={(open) => !open && setEditing(null)}
            >
                <DialogContent>
                    <DialogTitle>Ubah pantauan</DialogTitle>
                    <DialogDescription>
                        Mengubah aturan akan mengizinkan alert dikirim lagi
                        untuk tanggal data terakhir.
                    </DialogDescription>
                    {editing && (
                        <WatchForm
                            form={watchlistRoute.update.form(editing.id)}
                            commodities={commodities}
                            regions={regions}
                            initial={editing}
                            submitLabel="Simpan perubahan"
                            onSuccess={() => setEditing(null)}
                        />
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
}

function WatchForm({
    form,
    commodities,
    regions,
    initial,
    submitLabel,
    resetOnSuccess,
    onSuccess,
}: {
    form: ReturnType<typeof watchlistRoute.store.form>;
    commodities: Option[];
    regions: Option[];
    initial?: Watch;
    submitLabel: string;
    resetOnSuccess?: boolean;
    onSuccess?: () => void;
}) {
    const prefix = initial ? `edit-${initial.id}` : 'new';

    return (
        <Form
            {...form}
            options={{ preserveScroll: true }}
            resetOnSuccess={resetOnSuccess}
            onSuccess={onSuccess}
            className="space-y-4"
        >
            {({ processing, errors }) => (
                <>
                    <div className="grid gap-1.5">
                        <label
                            htmlFor={`${prefix}-commodity`}
                            className="text-sm font-medium"
                        >
                            Komoditas
                        </label>
                        <NativeSelect
                            id={`${prefix}-commodity`}
                            name="commodity_id"
                            defaultValue={initial?.commodity_id ?? ''}
                            required
                        >
                            <option value="" disabled>
                                Pilih komoditas
                            </option>
                            {commodities.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.name}
                                </option>
                            ))}
                        </NativeSelect>
                        <InputError message={errors.commodity_id} />
                    </div>
                    <div className="grid gap-1.5">
                        <label
                            htmlFor={`${prefix}-region`}
                            className="text-sm font-medium"
                        >
                            Wilayah
                        </label>
                        <NativeSelect
                            id={`${prefix}-region`}
                            name="region_id"
                            defaultValue={initial?.region_id ?? ''}
                        >
                            <option value="">Semua wilayah</option>
                            {regions.map((r) => (
                                <option key={r.id} value={r.id}>
                                    {r.name}
                                </option>
                            ))}
                        </NativeSelect>
                        <InputError message={errors.region_id} />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="grid gap-1.5">
                            <label
                                htmlFor={`${prefix}-direction`}
                                className="text-sm font-medium"
                            >
                                Arah
                            </label>
                            <NativeSelect
                                id={`${prefix}-direction`}
                                name="direction"
                                defaultValue={initial?.direction ?? 'up'}
                            >
                                <option value="up">Naik</option>
                                <option value="down">Turun</option>
                                <option value="both">Naik atau turun</option>
                            </NativeSelect>
                        </div>
                        <div className="grid gap-1.5">
                            <label
                                htmlFor={`${prefix}-threshold`}
                                className="text-sm font-medium"
                            >
                                Batas (%)
                            </label>
                            <Input
                                id={`${prefix}-threshold`}
                                name="threshold_pct"
                                type="number"
                                min={1}
                                max={200}
                                step="0.5"
                                defaultValue={initial?.threshold_pct ?? 10}
                                required
                            />
                            <InputError message={errors.threshold_pct} />
                        </div>
                    </div>
                    <label className="flex min-h-10 items-center gap-2 text-sm">
                        <input type="hidden" name="notify_email" value="0" />
                        <input
                            type="checkbox"
                            name="notify_email"
                            value="1"
                            defaultChecked={initial?.notify_email ?? true}
                            className="size-4 accent-[var(--olive)]"
                        />
                        Kirim juga lewat email
                    </label>
                    <Button
                        type="submit"
                        disabled={processing}
                        className="w-full sm:w-auto"
                    >
                        {submitLabel}
                    </Button>
                </>
            )}
        </Form>
    );
}

Watchlist.layout = {
    breadcrumbs: [{ title: 'Watchlist', href: watchlistRoute.index() }],
};

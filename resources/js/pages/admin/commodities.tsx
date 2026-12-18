import { Form, Head } from '@inertiajs/react';
import { useState } from 'react';
import { ConfirmDelete } from '@/components/confirm-delete';
import { Field } from '@/components/field';
import { PageHeader } from '@/components/page-header';
import { Panel } from '@/components/panel';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';
import { formatNumber } from '@/lib/format';
import admin from '@/routes/admin';

type Commodity = {
    id: number;
    name: string;
    category: string;
    unit: string;
    bi_commodity_id: string | null;
    wfp_name: string | null;
    metrics_count: number;
    can_delete: boolean;
};

export default function Commodities({
    commodities,
}: {
    commodities: Commodity[];
}) {
    const [editing, setEditing] = useState<Commodity | null>(null);

    return (
        <>
            <Head title="Komoditas" />
            <div className="flex flex-col gap-6 p-4 sm:p-6">
                <PageHeader
                    title="Komoditas"
                    description="ID BI (com_1 sampai com_21) menghubungkan komoditas ke PIHPS Bank Indonesia. Nama WFP menghubungkannya ke data bulanan WFP."
                />
                <div className="grid gap-6 xl:grid-cols-[1fr_2fr]">
                    <Panel title="Tambah komoditas">
                        <CommodityForm
                            form={admin.commodities.store.form()}
                            idPrefix="new"
                            submitLabel="Tambah"
                            resetOnSuccess
                        />
                    </Panel>
                    <Panel
                        title="Daftar komoditas"
                        description={`${commodities.length} komoditas.`}
                    >
                        <div
                            className="overflow-x-auto"
                            tabIndex={0}
                            role="region"
                            aria-label="Tabel, bisa digeser ke samping"
                        >
                            <table className="w-full min-w-[640px] text-sm">
                                <caption className="sr-only">
                                    Daftar komoditas
                                </caption>
                                <thead>
                                    <tr className="border-b text-left text-xs text-muted-foreground">
                                        <th
                                            scope="col"
                                            className="py-2 pr-3 font-normal"
                                        >
                                            Nama
                                        </th>
                                        <th
                                            scope="col"
                                            className="py-2 pr-3 font-normal"
                                        >
                                            Kategori
                                        </th>
                                        <th
                                            scope="col"
                                            className="py-2 pr-3 font-normal"
                                        >
                                            ID BI
                                        </th>
                                        <th
                                            scope="col"
                                            className="py-2 pr-3 font-normal"
                                        >
                                            Nama WFP
                                        </th>
                                        <th
                                            scope="col"
                                            className="py-2 pr-3 text-right font-normal"
                                        >
                                            Baris harga
                                        </th>
                                        <th
                                            scope="col"
                                            className="py-2 font-normal"
                                        >
                                            <span className="sr-only">
                                                Aksi
                                            </span>
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {commodities.map((c) => (
                                        <tr
                                            key={c.id}
                                            className="border-b last:border-0"
                                        >
                                            <td className="py-2.5 pr-3 font-medium">
                                                {c.name}
                                            </td>
                                            <td className="py-2.5 pr-3">
                                                {c.category}
                                            </td>
                                            <td className="py-2.5 pr-3 text-muted-foreground">
                                                {c.bi_commodity_id ?? '-'}
                                            </td>
                                            <td className="py-2.5 pr-3 text-muted-foreground">
                                                {c.wfp_name ?? '-'}
                                            </td>
                                            <td className="py-2.5 pr-3 text-right">
                                                {formatNumber(c.metrics_count)}
                                            </td>
                                            <td className="py-2.5">
                                                <div className="flex justify-end gap-2">
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() =>
                                                            setEditing(c)
                                                        }
                                                    >
                                                        Ubah
                                                        <span className="sr-only">
                                                            {' '}
                                                            {c.name}
                                                        </span>
                                                    </Button>
                                                    {c.can_delete && (
                                                        <ConfirmDelete
                                                            form={admin.commodities.destroy.form(
                                                                c.id,
                                                            )}
                                                            title={`Hapus ${c.name}?`}
                                                            description="Komoditas hanya bisa dihapus bila tidak punya data harga, WFP, atau watchlist."
                                                        />
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </Panel>
                </div>
            </div>
            <Dialog
                open={editing !== null}
                onOpenChange={(o) => !o && setEditing(null)}
            >
                <DialogContent>
                    <DialogTitle>Ubah komoditas</DialogTitle>
                    <DialogDescription>
                        Perubahan ID BI berlaku pada penarikan berikutnya.
                    </DialogDescription>
                    {editing && (
                        <CommodityForm
                            form={admin.commodities.update.form(editing.id)}
                            idPrefix={`edit-${editing.id}`}
                            initial={editing}
                            submitLabel="Simpan"
                            onSuccess={() => setEditing(null)}
                        />
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
}

function CommodityForm({
    form,
    idPrefix,
    initial,
    submitLabel,
    resetOnSuccess,
    onSuccess,
}: {
    form: ReturnType<typeof admin.commodities.store.form>;
    idPrefix: string;
    initial?: Commodity;
    submitLabel: string;
    resetOnSuccess?: boolean;
    onSuccess?: () => void;
}) {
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
                    <Field
                        idPrefix={idPrefix}
                        label="Nama"
                        name="name"
                        defaultValue={initial?.name}
                        required
                        error={errors.name}
                    />
                    <div className="grid grid-cols-2 gap-3">
                        <Field
                            idPrefix={idPrefix}
                            label="Kategori"
                            name="category"
                            defaultValue={initial?.category}
                            required
                            error={errors.category}
                        />
                        <Field
                            idPrefix={idPrefix}
                            label="Satuan"
                            name="unit"
                            defaultValue={initial?.unit ?? 'kg'}
                            required
                            error={errors.unit}
                        />
                    </div>
                    <Field
                        idPrefix={idPrefix}
                        label="ID BI PIHPS"
                        name="bi_commodity_id"
                        defaultValue={initial?.bi_commodity_id ?? ''}
                        placeholder="com_16"
                        error={errors.bi_commodity_id}
                    />
                    <Field
                        idPrefix={idPrefix}
                        label="Nama komoditas WFP"
                        name="wfp_name"
                        defaultValue={initial?.wfp_name ?? ''}
                        placeholder="Chili (bird's eye, red)"
                        error={errors.wfp_name}
                    />
                    <Button type="submit" disabled={processing}>
                        {submitLabel}
                    </Button>
                </>
            )}
        </Form>
    );
}

Commodities.layout = {
    breadcrumbs: [{ title: 'Komoditas', href: admin.commodities.index() }],
};

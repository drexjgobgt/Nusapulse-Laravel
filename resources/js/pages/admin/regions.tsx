import { Form, Head } from '@inertiajs/react';
import { useState } from 'react';
import { ConfirmDelete } from '@/components/confirm-delete';
import { Field } from '@/components/field';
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
import { formatNumber } from '@/lib/format';
import admin from '@/routes/admin';
import type { Option } from '@/types';

type Region = {
    id: number;
    province_id: number;
    province: { id: number; name: string };
    bps_code: string;
    name: string;
    latitude: number;
    longitude: number;
    is_production_hub: boolean;
    bmkg_adm4_code: string | null;
    bi_regency_id: number | null;
    aliases_count: number;
    metrics_count: number;
    can_delete: boolean;
};

export default function Regions({
    regions,
    provinces,
}: {
    regions: Region[];
    provinces: Option[];
}) {
    const [editing, setEditing] = useState<Region | null>(null);

    return (
        <>
            <Head title="Wilayah" />
            <div className="flex flex-col gap-6 p-4 sm:p-6">
                <PageHeader
                    title="Wilayah"
                    description="Koordinat dipakai untuk cuaca, kode adm4 untuk prakiraan BMKG, dan ID kota BI untuk harga PIHPS."
                />
                <div className="grid gap-6 xl:grid-cols-[1fr_2fr]">
                    <Panel title="Tambah wilayah">
                        <RegionForm
                            form={admin.regions.store.form()}
                            provinces={provinces}
                            idPrefix="new"
                            submitLabel="Tambah"
                            resetOnSuccess
                        />
                    </Panel>
                    <Panel
                        title="Daftar wilayah"
                        description={`${regions.length} wilayah.`}
                    >
                        <div
                            className="overflow-x-auto"
                            tabIndex={0}
                            role="region"
                            aria-label="Tabel, bisa digeser ke samping"
                        >
                            <table className="w-full min-w-[680px] text-sm">
                                <caption className="sr-only">
                                    Daftar wilayah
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
                                            Provinsi
                                        </th>
                                        <th
                                            scope="col"
                                            className="py-2 pr-3 font-normal"
                                        >
                                            Kode BPS
                                        </th>
                                        <th
                                            scope="col"
                                            className="py-2 pr-3 font-normal"
                                        >
                                            ID BI
                                        </th>
                                        <th
                                            scope="col"
                                            className="py-2 pr-3 text-right font-normal"
                                        >
                                            Alias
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
                                    {regions.map((r) => (
                                        <tr
                                            key={r.id}
                                            className="border-b last:border-0"
                                        >
                                            <td className="py-2.5 pr-3 font-medium">
                                                {r.name}
                                                {r.is_production_hub && (
                                                    <span className="block text-xs font-normal text-muted-foreground">
                                                        Sentra produksi
                                                    </span>
                                                )}
                                            </td>
                                            <td className="py-2.5 pr-3">
                                                {r.province.name}
                                            </td>
                                            <td className="py-2.5 pr-3">
                                                {r.bps_code}
                                            </td>
                                            <td className="py-2.5 pr-3 text-muted-foreground">
                                                {r.bi_regency_id ?? '-'}
                                            </td>
                                            <td className="py-2.5 pr-3 text-right">
                                                {r.aliases_count}
                                            </td>
                                            <td className="py-2.5 pr-3 text-right">
                                                {formatNumber(r.metrics_count)}
                                            </td>
                                            <td className="py-2.5">
                                                <div className="flex justify-end gap-2">
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() =>
                                                            setEditing(r)
                                                        }
                                                    >
                                                        Ubah
                                                        <span className="sr-only">
                                                            {' '}
                                                            {r.name}
                                                        </span>
                                                    </Button>
                                                    {r.can_delete && (
                                                        <ConfirmDelete
                                                            form={admin.regions.destroy.form(
                                                                r.id,
                                                            )}
                                                            title={`Hapus ${r.name}?`}
                                                            description="Wilayah hanya bisa dihapus bila tidak punya data harga, cuaca, WFP, alias, atau watchlist."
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
                <DialogContent className="max-h-[90dvh] overflow-y-auto">
                    <DialogTitle>Ubah wilayah</DialogTitle>
                    <DialogDescription>
                        Perubahan berlaku pada penarikan berikutnya.
                    </DialogDescription>
                    {editing && (
                        <RegionForm
                            form={admin.regions.update.form(editing.id)}
                            provinces={provinces}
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

function RegionForm({
    form,
    provinces,
    idPrefix,
    initial,
    submitLabel,
    resetOnSuccess,
    onSuccess,
}: {
    form: ReturnType<typeof admin.regions.store.form>;
    provinces: Option[];
    idPrefix: string;
    initial?: Region;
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
                    <div className="grid gap-1.5">
                        <label
                            htmlFor={`${idPrefix}-province_id`}
                            className="text-sm font-medium"
                        >
                            Provinsi
                        </label>
                        <NativeSelect
                            id={`${idPrefix}-province_id`}
                            name="province_id"
                            defaultValue={initial?.province_id ?? ''}
                            required
                        >
                            <option value="" disabled>
                                Pilih provinsi
                            </option>
                            {provinces.map((p) => (
                                <option key={p.id} value={p.id}>
                                    {p.name}
                                </option>
                            ))}
                        </NativeSelect>
                        <InputError message={errors.province_id} />
                    </div>
                    <div className="grid grid-cols-[2fr_1fr] gap-3">
                        <Field
                            idPrefix={idPrefix}
                            label="Nama"
                            name="name"
                            defaultValue={initial?.name}
                            placeholder="Kota Bogor"
                            required
                            error={errors.name}
                        />
                        <Field
                            idPrefix={idPrefix}
                            label="Kode BPS"
                            name="bps_code"
                            defaultValue={initial?.bps_code}
                            placeholder="3271"
                            required
                            inputMode="numeric"
                            error={errors.bps_code}
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <Field
                            idPrefix={idPrefix}
                            label="Lintang"
                            name="latitude"
                            type="number"
                            step="0.0001"
                            defaultValue={initial?.latitude}
                            required
                            error={errors.latitude}
                        />
                        <Field
                            idPrefix={idPrefix}
                            label="Bujur"
                            name="longitude"
                            type="number"
                            step="0.0001"
                            defaultValue={initial?.longitude}
                            required
                            error={errors.longitude}
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <Field
                            idPrefix={idPrefix}
                            label="Kode adm4 BMKG"
                            name="bmkg_adm4_code"
                            defaultValue={initial?.bmkg_adm4_code ?? ''}
                            placeholder="32.71.01.1001"
                            error={errors.bmkg_adm4_code}
                        />
                        <Field
                            idPrefix={idPrefix}
                            label="ID kota BI"
                            name="bi_regency_id"
                            type="number"
                            min={1}
                            defaultValue={initial?.bi_regency_id ?? ''}
                            error={errors.bi_regency_id}
                        />
                    </div>
                    <label className="flex min-h-10 items-center gap-2 text-sm">
                        <input
                            type="hidden"
                            name="is_production_hub"
                            value="0"
                        />
                        <input
                            type="checkbox"
                            name="is_production_hub"
                            value="1"
                            defaultChecked={initial?.is_production_hub ?? false}
                            className="size-4 accent-[var(--olive)]"
                        />
                        Sentra produksi
                    </label>
                    <Button type="submit" disabled={processing}>
                        {submitLabel}
                    </Button>
                </>
            )}
        </Form>
    );
}

Regions.layout = {
    breadcrumbs: [{ title: 'Wilayah', href: admin.regions.index() }],
};

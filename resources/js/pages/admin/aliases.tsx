import { Form, Head } from '@inertiajs/react';
import { ConfirmDelete } from '@/components/confirm-delete';
import { Field } from '@/components/field';
import InputError from '@/components/input-error';
import { NativeSelect } from '@/components/native-select';
import { PageHeader } from '@/components/page-header';
import { Panel } from '@/components/panel';
import { Button } from '@/components/ui/button';
import admin from '@/routes/admin';
import type { Option } from '@/types';

type Alias = {
    id: number;
    source: string;
    raw_name: string;
    region_id: number;
    region: { id: number; name: string };
};

export default function Aliases({
    aliases,
    regions,
}: {
    aliases: Alias[];
    regions: Option[];
}) {
    return (
        <>
            <Head title="Alias wilayah" />
            <div className="flex flex-col gap-6 p-4 sm:p-6">
                <PageHeader
                    title="Alias wilayah"
                    description="Nama wilayah dari tiap sumber tidak selalu sama (misal 'JEMBER' di WFP). Alias memetakannya ke wilayah yang benar. Setelah menambah alias, baris karantina UNMAPPED_REGION bisa diproses ulang."
                />
                <div className="grid gap-6 xl:grid-cols-[1fr_2fr]">
                    <Panel title="Tambah alias">
                        <Form
                            {...admin.aliases.store.form()}
                            options={{ preserveScroll: true }}
                            resetOnSuccess
                            className="space-y-4"
                        >
                            {({ processing, errors }) => (
                                <>
                                    <Field
                                        idPrefix="new"
                                        label="Kode sumber"
                                        name="source"
                                        placeholder="WFP"
                                        required
                                        error={errors.source}
                                        hint="Huruf kapital dan garis bawah, misal PIHPS_MIRROR."
                                    />
                                    <Field
                                        idPrefix="new"
                                        label="Nama di sumber"
                                        name="raw_name"
                                        placeholder="KOTA BOGOR"
                                        required
                                        error={errors.raw_name}
                                    />
                                    <div className="grid gap-1.5">
                                        <label
                                            htmlFor="new-region_id"
                                            className="text-sm font-medium"
                                        >
                                            Wilayah
                                        </label>
                                        <NativeSelect
                                            id="new-region_id"
                                            name="region_id"
                                            defaultValue=""
                                            required
                                        >
                                            <option value="" disabled>
                                                Pilih wilayah
                                            </option>
                                            {regions.map((r) => (
                                                <option key={r.id} value={r.id}>
                                                    {r.name}
                                                </option>
                                            ))}
                                        </NativeSelect>
                                        <InputError
                                            message={errors.region_id}
                                        />
                                    </div>
                                    <Button type="submit" disabled={processing}>
                                        Tambah alias
                                    </Button>
                                </>
                            )}
                        </Form>
                    </Panel>
                    <Panel
                        title="Daftar alias"
                        description={`${aliases.length} alias.`}
                    >
                        <div
                            className="overflow-x-auto"
                            tabIndex={0}
                            role="region"
                            aria-label="Tabel, bisa digeser ke samping"
                        >
                            <table className="w-full min-w-[520px] text-sm">
                                <caption className="sr-only">
                                    Daftar alias wilayah
                                </caption>
                                <thead>
                                    <tr className="border-b text-left text-xs text-muted-foreground">
                                        <th
                                            scope="col"
                                            className="py-2 pr-3 font-normal"
                                        >
                                            Sumber
                                        </th>
                                        <th
                                            scope="col"
                                            className="py-2 pr-3 font-normal"
                                        >
                                            Nama di sumber
                                        </th>
                                        <th
                                            scope="col"
                                            className="py-2 pr-3 font-normal"
                                        >
                                            Wilayah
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
                                    {aliases.map((a) => (
                                        <tr
                                            key={a.id}
                                            className="border-b last:border-0"
                                        >
                                            <td className="py-2.5 pr-3 text-muted-foreground">
                                                {a.source}
                                            </td>
                                            <td className="py-2.5 pr-3 font-medium">
                                                {a.raw_name}
                                            </td>
                                            <td className="py-2.5 pr-3">
                                                {a.region.name}
                                            </td>
                                            <td className="py-2.5 text-right">
                                                <ConfirmDelete
                                                    form={admin.aliases.destroy.form(
                                                        a.id,
                                                    )}
                                                    title={`Hapus alias "${a.raw_name}"?`}
                                                    description="Baris berikutnya dengan nama ini akan masuk karantina sampai ada alias baru."
                                                />
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </Panel>
                </div>
            </div>
        </>
    );
}

Aliases.layout = {
    breadcrumbs: [{ title: 'Alias wilayah', href: admin.aliases.index() }],
};

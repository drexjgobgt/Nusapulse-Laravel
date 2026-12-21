import { Head, Link } from '@inertiajs/react';
import type { ReactNode } from 'react';
import { Delta } from '@/components/delta';
import { PageHeader } from '@/components/page-header';
import { Panel } from '@/components/panel';
import { StatusPill } from '@/components/status-pill';
import { formatDate, formatNumber, formatPct } from '@/lib/format';
import { cn } from '@/lib/utils';
import { signals as signalsRoute } from '@/routes';
import anomalies from '@/routes/anomalies';
import prices from '@/routes/prices';

type Status = 'waspada' | 'perhatian' | 'normal' | 'nodata';

type Driver = {
    metric_id: number;
    commodity_id: number;
    commodity: string;
    wow: number;
    anomaly: boolean;
};

type Signal = {
    region_id: number;
    region: string;
    price_date: string | null;
    score: number | null;
    status: Status;
    rank: number | null;
    components: {
        price: {
            score: number | null;
            weight: number;
            rising: number;
            tracked: number;
        };
        anomaly: { score: number | null; weight: number; count: number };
        rain: { score: number | null; weight: number; mm: number | null };
    };
    drivers: Driver[];
};

type Props = {
    signals: Signal[];
    summary: {
        waspada: number;
        perhatian: number;
        normal: number;
        nodata: number;
    };
    latest_price_date: string | null;
    weather_through: string | null;
    methodology: {
        weights: { price: number; anomaly: number; rain: number };
        rising_threshold_pct: number;
        rising_share_full_pct: number;
        anomaly_full_count: number;
        rain_full_mm: number;
        waspada_min: number;
        perhatian_min: number;
    };
};

const STATUS_BAR: Record<Status, string> = {
    waspada: 'bg-up',
    perhatian: 'bg-warning',
    normal: 'bg-olive',
    nodata: 'bg-muted-foreground',
};

function ComponentRow({
    label,
    weight,
    score,
    detail,
}: {
    label: string;
    weight: number;
    score: number | null;
    detail: ReactNode;
}) {
    return (
        <div>
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <div className="text-sm font-medium">{label}</div>
                    <div className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                        {score === null ? 'Belum cukup data' : detail}
                    </div>
                </div>
                <div className="flex shrink-0 flex-col items-end text-right text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                    {score !== null && <span>skor {score}</span>}
                    <span>bobot {weight}%</span>
                </div>
            </div>
            {score !== null && (
                <div
                    className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"
                    aria-hidden="true"
                >
                    <div
                        className="h-full rounded-full bg-primary/70"
                        style={{ width: `${score}%` }}
                    />
                </div>
            )}
        </div>
    );
}

export default function Signals({
    signals,
    summary,
    latest_price_date,
    weather_through,
    methodology,
}: Props) {
    const summaryItems: {
        key: Status;
        label: string;
        count: number;
        dot: string;
    }[] = [
        {
            key: 'waspada',
            label: 'Waspada',
            count: summary.waspada,
            dot: 'bg-up',
        },
        {
            key: 'perhatian',
            label: 'Perhatian',
            count: summary.perhatian,
            dot: 'bg-warning',
        },
        {
            key: 'normal',
            label: 'Normal',
            count: summary.normal,
            dot: 'bg-olive',
        },
        {
            key: 'nodata',
            label: 'Belum ada data',
            count: summary.nodata,
            dot: 'bg-muted-foreground',
        },
    ];

    const weatherNote = weather_through
        ? ` hingga ${formatDate(weather_through)}`
        : '';
    const dateSummary = [
        latest_price_date
            ? `Harga terbaru ${formatDate(latest_price_date)}`
            : null,
        weather_through ? `Cuaca hingga ${formatDate(weather_through)}` : null,
    ]
        .filter(Boolean)
        .join(' · ');

    return (
        <>
            <Head title="Sinyal dini wilayah" />
            <div className="flex w-full flex-col gap-5 p-4 sm:gap-6 sm:p-6">
                <PageHeader
                    title="Sinyal dini wilayah"
                    description="Indikator indikatif dari tekanan harga, anomali, dan curah hujan; bukan prediksi."
                />

                <div>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        {summaryItems.map((item) => (
                            <div
                                key={item.key}
                                className="rounded-xl border bg-card p-4"
                            >
                                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                    <span
                                        aria-hidden="true"
                                        className={cn(
                                            'size-1.5 shrink-0 rounded-full',
                                            item.dot,
                                        )}
                                    />
                                    {item.label}
                                </div>
                                <div className="mt-1.5 text-2xl leading-none font-semibold tracking-tight tabular-nums">
                                    {item.count}
                                </div>
                            </div>
                        ))}
                    </div>
                    <p className="mt-3 text-xs text-muted-foreground">
                        {dateSummary || 'Belum ada data harga maupun cuaca.'}
                    </p>
                </div>

                <div className="grid min-w-0 gap-4 sm:gap-5 md:grid-cols-2">
                    {signals.map((signal) => {
                        const anomalyHref = `${anomalies.index.url()}?${new URLSearchParams({ region: String(signal.region_id) })}`;

                        return (
                            <article
                                key={signal.region_id}
                                className="min-w-0 rounded-xl border bg-card p-4 text-card-foreground sm:p-5"
                            >
                                <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
                                    <div className="flex min-w-0 items-baseline gap-2">
                                        {signal.rank !== null && (
                                            <span className="shrink-0 text-xs font-medium text-muted-foreground tabular-nums">
                                                #{signal.rank}
                                            </span>
                                        )}
                                        <h2 className="min-w-0 text-[15px] leading-snug font-semibold tracking-[-0.01em]">
                                            {signal.region}
                                        </h2>
                                    </div>
                                    <StatusPill status={signal.status} />
                                </div>

                                {signal.status === 'nodata' ? (
                                    <p className="mt-4 text-sm text-muted-foreground">
                                        Belum ada data harga untuk wilayah ini
                                    </p>
                                ) : (
                                    <>
                                        <div className="mt-4">
                                            <div className="flex items-baseline gap-1">
                                                <span className="text-4xl leading-none font-semibold tracking-tight tabular-nums">
                                                    {signal.score}
                                                </span>
                                                <span className="text-sm text-muted-foreground">
                                                    /100
                                                </span>
                                            </div>
                                            <div
                                                className="mt-3 h-2 overflow-hidden rounded-full bg-muted"
                                                aria-hidden="true"
                                            >
                                                <div
                                                    className={cn(
                                                        'h-full rounded-full',
                                                        STATUS_BAR[
                                                            signal.status
                                                        ],
                                                    )}
                                                    style={{
                                                        width: `${signal.score ?? 0}%`,
                                                    }}
                                                />
                                            </div>
                                            <p className="mt-2 text-xs text-muted-foreground">
                                                Harga per{' '}
                                                {formatDate(signal.price_date)}
                                            </p>
                                        </div>

                                        <div className="mt-5 flex flex-col gap-4 border-t pt-4">
                                            <ComponentRow
                                                label="Tekanan harga"
                                                weight={
                                                    signal.components.price
                                                        .weight
                                                }
                                                score={
                                                    signal.components.price
                                                        .score
                                                }
                                                detail={`${signal.components.price.rising} dari ${signal.components.price.tracked} naik ≥${formatPct(methodology.rising_threshold_pct, false)}`}
                                            />
                                            <ComponentRow
                                                label="Anomali 7 hari"
                                                weight={
                                                    signal.components.anomaly
                                                        .weight
                                                }
                                                score={
                                                    signal.components.anomaly
                                                        .score
                                                }
                                                detail={
                                                    <>
                                                        {signal.components
                                                            .anomaly.count >
                                                        0 ? (
                                                            <Link
                                                                href={
                                                                    anomalyHref
                                                                }
                                                                className="underline-offset-2 hover:underline"
                                                            >
                                                                {
                                                                    signal
                                                                        .components
                                                                        .anomaly
                                                                        .count
                                                                }{' '}
                                                                anomali
                                                            </Link>
                                                        ) : (
                                                            '0 anomali'
                                                        )}{' '}
                                                        / 7 hari
                                                    </>
                                                }
                                            />
                                            <ComponentRow
                                                label="Curah hujan"
                                                weight={
                                                    signal.components.rain
                                                        .weight
                                                }
                                                score={
                                                    signal.components.rain.score
                                                }
                                                detail={`${formatNumber(signal.components.rain.mm)} mm / 7 hari${weatherNote}`}
                                            />
                                        </div>

                                        <div className="mt-5 border-t pt-4">
                                            <h3 className="text-xs font-medium text-muted-foreground">
                                                Pemicu utama
                                            </h3>
                                            {signal.drivers.length === 0 ? (
                                                <p className="mt-2 text-sm text-muted-foreground">
                                                    Belum ada perubahan harga
                                                    mingguan yang tercatat.
                                                </p>
                                            ) : (
                                                <ul className="mt-2 divide-y">
                                                    {signal.drivers.map(
                                                        (driver) => (
                                                            <li
                                                                key={
                                                                    driver.metric_id
                                                                }
                                                                className="flex min-h-11 items-center justify-between gap-3 py-2 first:pt-0 last:pb-0 lg:min-h-0"
                                                            >
                                                                <Link
                                                                    href={
                                                                        driver.anomaly
                                                                            ? anomalies.show(
                                                                                  driver.metric_id,
                                                                              )
                                                                            : `${prices.index.url()}?${new URLSearchParams(
                                                                                  {
                                                                                      commodity:
                                                                                          String(
                                                                                              driver.commodity_id,
                                                                                          ),
                                                                                      region: String(
                                                                                          signal.region_id,
                                                                                      ),
                                                                                  },
                                                                              )}`
                                                                    }
                                                                    className="min-w-0 text-sm font-medium underline-offset-2 hover:underline"
                                                                >
                                                                    {
                                                                        driver.commodity
                                                                    }
                                                                </Link>
                                                                <Delta
                                                                    value={
                                                                        driver.wow
                                                                    }
                                                                    compact
                                                                    className="shrink-0"
                                                                />
                                                            </li>
                                                        ),
                                                    )}
                                                </ul>
                                            )}
                                        </div>
                                    </>
                                )}
                            </article>
                        );
                    })}
                </div>

                <Panel
                    title="Cara menghitung"
                    description="Skor tiap wilayah adalah rata-rata berbobot tiga komponen, dihitung saat halaman dibuka."
                >
                    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
                        <div>
                            <h3 className="text-[13px] font-medium">
                                Komponen dan bobot
                            </h3>
                            <ul className="mt-2 divide-y text-sm">
                                <li className="py-3 first:pt-0">
                                    <div className="flex items-baseline justify-between gap-3">
                                        <span className="font-medium">
                                            Tekanan harga
                                        </span>
                                        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                                            bobot {methodology.weights.price}%
                                        </span>
                                    </div>
                                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                                        Porsi komoditas yang naik ≥
                                        {formatPct(
                                            methodology.rising_threshold_pct,
                                            false,
                                        )}{' '}
                                        sepekan pada tanggal harga terakhir
                                        wilayah. Skor penuh bila ≥
                                        {formatPct(
                                            methodology.rising_share_full_pct,
                                            false,
                                        )}{' '}
                                        komoditas naik.
                                    </p>
                                </li>
                                <li className="py-3">
                                    <div className="flex items-baseline justify-between gap-3">
                                        <span className="font-medium">
                                            Anomali 7 hari
                                        </span>
                                        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                                            bobot {methodology.weights.anomaly}%
                                        </span>
                                    </div>
                                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                                        Jumlah anomali harga dalam 7 hari
                                        berakhir pada tanggal harga wilayah.
                                        Skor penuh{' '}
                                        {methodology.anomaly_full_count}{' '}
                                        anomali.
                                    </p>
                                </li>
                                <li className="py-3 last:pb-0">
                                    <div className="flex items-baseline justify-between gap-3">
                                        <span className="font-medium">
                                            Curah hujan 7 hari
                                        </span>
                                        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                                            bobot {methodology.weights.rain}%
                                        </span>
                                    </div>
                                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                                        Total curah hujan{' '}
                                        {weather_through
                                            ? `7 hari berakhir ${formatDate(weather_through)}`
                                            : '7 hari terakhir'}
                                        . Skor penuh{' '}
                                        {formatNumber(methodology.rain_full_mm)}{' '}
                                        mm.
                                    </p>
                                </li>
                            </ul>
                        </div>

                        <div className="flex flex-col gap-4">
                            <div>
                                <h3 className="text-[13px] font-medium">
                                    Ambang status
                                </h3>
                                <ul className="mt-2 flex flex-col gap-2 text-sm">
                                    <li className="flex items-center justify-between gap-3">
                                        <StatusPill status="waspada" />
                                        <span className="text-xs text-muted-foreground tabular-nums">
                                            skor ≥ {methodology.waspada_min}
                                        </span>
                                    </li>
                                    <li className="flex items-center justify-between gap-3">
                                        <StatusPill status="perhatian" />
                                        <span className="text-xs text-muted-foreground tabular-nums">
                                            skor ≥ {methodology.perhatian_min}
                                        </span>
                                    </li>
                                    <li className="flex items-center justify-between gap-3">
                                        <StatusPill status="normal" />
                                        <span className="text-xs text-muted-foreground tabular-nums">
                                            skor &lt;{' '}
                                            {methodology.perhatian_min}
                                        </span>
                                    </li>
                                    <li className="flex items-center justify-between gap-3">
                                        <StatusPill status="nodata" />
                                        <span className="text-xs text-muted-foreground">
                                            tanpa data harga
                                        </span>
                                    </li>
                                </ul>
                            </div>

                            <p className="text-xs leading-relaxed text-muted-foreground">
                                Komponen yang datanya tidak tersedia dikeluarkan
                                dari perhitungan dan bobot komponen tersisa
                                dinormalkan; data yang tidak ada tidak dihitung
                                sebagai nol. Hujan dihitung dari sumber historis
                                (utamakan Open-Meteo, lalu NASA POWER, tanpa
                                prakiraan).
                            </p>

                            <p className="border-l-2 pl-3 text-sm leading-relaxed">
                                Skor indikatif untuk menentukan prioritas
                                pemeriksaan; bukan prediksi harga atau
                                rekomendasi kebijakan.
                            </p>
                        </div>
                    </div>
                </Panel>
            </div>
        </>
    );
}

Signals.layout = {
    breadcrumbs: [{ title: 'Sinyal dini', href: signalsRoute() }],
};

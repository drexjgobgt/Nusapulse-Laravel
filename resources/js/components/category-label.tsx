const LABELS: Record<string, string> = {
    CUACA_EKSTREM: 'Dugaan: cuaca ekstrem',
    GANGGUAN_DISTRIBUSI: 'Dugaan: gangguan distribusi',
    TREN_MUSIMAN: 'Dugaan: tren musiman',
    KENAIKAN_BIAYA_PRODUKSI: 'Dugaan: biaya produksi naik',
    TIDAK_DIKETAHUI: 'Penyebab belum diketahui',
};

export function categoryLabel(category: string | null | undefined): string {
    return category ? (LABELS[category] ?? category) : 'Belum dijelaskan';
}

export function providerLabel(provider: string | null | undefined): string {
    return provider === 'gemini'
        ? 'Gemini'
        : provider === 'rule-based'
          ? 'aturan bawaan'
          : '-';
}

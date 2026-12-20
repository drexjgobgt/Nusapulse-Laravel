export type Option = {
    id: number;
    name: string;
    category?: string;
    unit?: string;
};

export type Freshness = {
    latest: string | null;
    days_old: number | null;
    stale: boolean;
    sample: boolean;
};

export type SourceHealth = {
    source: string;
    domain: string;
    status: string;
    rows_valid: number;
    rows_fetched: number;
    latest_date: string | null;
    finished_at: string | null;
    error: string | null;
};

export type Paginated<T> = {
    data: T[];
    current_page: number;
    last_page: number;
    from: number | null;
    to: number | null;
    total: number;
    prev_page_url: string | null;
    next_page_url: string | null;
};

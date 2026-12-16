'use client';

import { useMemo } from 'react';
import type { IndustryComparison } from '@/lib/research/industryComparison';
import { useClientQuery } from '@/lib/utils/clientQuery';

type IndustryStatus = 'idle' | 'loading' | 'ready' | 'unavailable' | 'forbidden' | 'error';

export function useIndustryComparison(country: 'KR' | 'US', ticker: string, enabled = true) {
    const load = useMemo(() => enabled && ticker ? async (signal: AbortSignal) => {
        const query = new URLSearchParams({ country, ticker });
        const response = await fetch(`/api/industry-comparison?${query}`, { signal });
        if (response.status === 401 || response.status === 403) return { status: 'forbidden', data: null } as const;
        if (!response.ok) throw new Error('Industry comparison unavailable');
        const { data }: { data: IndustryComparison | null } = await response.json();
        if (!data?.rows.some(row => row.average !== null)) return { status: 'unavailable', data: data ?? null } as const;
        return { status: 'ready', data } as const;
    } : null, [country, enabled, ticker]);
    const { result, retry } = useClientQuery(load);
    const status: IndustryStatus = result?.data?.status ?? (result?.error ? 'error' : load ? 'loading' : 'idle');
    return { status, data: result?.data?.data ?? null, retry };
}

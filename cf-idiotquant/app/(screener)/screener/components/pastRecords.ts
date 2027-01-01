import type { RecordedStop } from '@/lib/pastTrip';

const KEEP_ANSWERS = 60 * 60_000;
const answers = new Map<string, { answer: unknown; until: number }>();

export const askPast = async <T,>(query: Record<string, string>, signal: AbortSignal) => {
    const asked = `${new URLSearchParams(query)}`, key = `${document.documentElement.lang}?${asked}`, kept = answers.get(key);
    if (kept && Date.now() < kept.until) return kept.answer as T;
    const response = await fetch(`/api/user/expedition/past?${asked}`, { signal, cache: 'no-store' });
    if (!response.ok) throw new Error('past_trip_unavailable');
    const answer = await response.json() as T;
    answers.set(key, { answer, until: Date.now() + KEEP_ANSWERS });
    return answer;
};
export const loadMonths = async (signal: AbortSignal) => (await askPast<{ months: string[] }>({}, signal)).months;
export const loadStops = async (months: string[], code: string, signal: AbortSignal) =>
    (await Promise.all(months.map(month => askPast<{ stop: RecordedStop | null }>({ month, code }, signal)))).flatMap(({ stop }) => stop ?? []);

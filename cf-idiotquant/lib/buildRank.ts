import type { PickSize, RecordedStop } from '@/lib/pastTrip';
import { holding } from '@/lib/pastTrip';

export type RankPeriod = { from: string; to: string; everyone: number; marks: number[] };
export type RankAnswer = { periods: RankPeriod[]; savedDay: string | null };
export type Placed = { mine: number; everyone: number; middle: number; higher: number; marks: number[] };
export type RankedMonth = Placed & { month: string };
export type BuildRank =
    | { kind: 'preparing' }
    | { kind: 'unranked'; months: { month: string; found: number | null }[]; short: number; skipped: number }
    | { kind: 'ranked'; year: Placed; months: RankedMonth[]; since: (Placed & { month: string }) | null };

export const FEWEST_FOUND = 5;
export const MARK_SCALE = 1e4;

function place({ marks, everyone }: RankPeriod, mine: number): Placed {
    const rounded = Math.round(mine * MARK_SCALE), above = marks.findIndex(mark => mark > rounded);
    return { mine, everyone, marks, middle: marks[(marks.length - 1) / 2] / MARK_SCALE, higher: above < 0 ? 0 : Math.min(1, (marks.length - above) / (marks.length - 1)) };
}

export const topPercent = (higher: number) => Math.min(100, Math.max(1, Math.ceil(higher * 100 - 1e-9)));
export const upperHalf = ({ higher }: Placed) => higher <= .5;

const compounded = (changes: number[]) => changes.reduce((total, change) => total * (1 + change), 1) - 1;

export function rankBuild(stops: RecordedStop[], size: PickSize, { periods, savedDay }: RankAnswer): BuildRank {
    const last = periods.reduce((latest, { to }) => to > latest ? to : latest, ''), first = periods.reduce((earliest, { from }) => from < earliest ? from : earliest, last);
    const visited = stops.filter(({ month }) => month >= first && month < last);
    const periodOf = (from: string, to: string) => periods.find(period => period.from === from && period.to === to);
    if (!visited.length || visited[0].month !== first) return { kind: 'preparing' };
    const held = visited.map(stop => ({ stop, next: visited[visited.indexOf(stop) + 1]?.month ?? last, result: holding(stop, size) }));
    const months = held.flatMap(({ stop, next, result }) => {
        const period = periodOf(stop.month, next);
        return period && result.kind === 'visited' && result.found >= FEWEST_FOUND && result.average !== null ? [{ month: stop.month, from: stop.from, ...place(period, result.average) }] : [];
    });
    if (months.length < visited.length) {
        const found = visited.map(stop => ({ month: stop.month, found: stop.kind === 'visited' ? stop.found : null }));
        const short = found.filter(({ found }) => found !== null && found < FEWEST_FOUND).length, skipped = found.filter(({ found }) => found === null).length;
        return short || skipped ? { kind: 'unranked', months: found, short, skipped } : { kind: 'preparing' };
    }
    const from = (index: number) => {
        const period = periodOf(months[index].month, last);
        return period && place(period, compounded(months.slice(index).map(({ mine }) => mine)));
    };
    const year = from(0), start = savedDay === null ? -1 : months.findIndex(month => month.from >= savedDay), since = start < 0 ? undefined : from(start);
    if (!year) return { kind: 'preparing' };
    return { kind: 'ranked', year, months, since: since ? { ...since, month: months[start].month } : null };
}

function shareBelow(marks: number[], value: number) {
    const at = marks.findIndex(mark => mark >= value);
    if (at < 0) return 1;
    if (at === 0) return 0;
    return (at - 1 + (value - marks[at - 1]) / (marks[at] - marks[at - 1])) / (marks.length - 1);
}

export function spreadOf(marks: number[], low: number, high: number, step: number) {
    const count = Math.round((high - low) / step), edge = (index: number) => shareBelow(marks, (low + index * step) * MARK_SCALE);
    return Array.from({ length: count }, (_, index) => (index === count - 1 ? 1 : edge(index + 1)) - (index === 0 ? 0 : edge(index)));
}

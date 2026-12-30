import { EMPTY_BUILD, type ConditionId } from '@/app/(screener)/screener/build';
import { applyDiscovery, PROGRESSION_RECIPE, PROGRESSION_SKILLS } from '@/app/(screener)/screener/discovery';
import { DEFAULT_SORT, sortList } from '@/app/(screener)/screener/filters';
import { changeIn, LATER_MONTHS, meanChange, MOST_PICKS, pastOutcome, PICK_SIZES, type PickSize, type ScanStock } from '@/lib/pastTrip';

export type RankPeriod = { from: string; to: string; everyone: number; marks: number[] };
export type BuildRanks = { size: PickSize; builds: number; periods: RankPeriod[] };

export const RANKED_CONDITIONS = ['profit', 'graham', 'outlier', 'preferred', 'holding', 'mktcap', 'pbr', 'per', 'ncav', 'roe'] as const satisfies readonly ConditionId[];
export const FEWEST_FOUND = 5;
export const MARK_STEPS = 1000;
export const MARK_SCALE = 1e4;
const CHANGE_SCALE = 1e6, NO_CHANGE = -(2 ** 31);

const conditions = RANKED_CONDITIONS.map(id => {
    const skill = PROGRESSION_SKILLS.find(entry => entry.id === id)!;
    return { id, most: skill.levels('KR').length, rank: skill.rank };
});
const COMBINATIONS = conditions.reduce((total, { most }) => total * (most + 1), 1);

type Month = { count: number; reached: Uint8Array[]; byRank: (Uint16Array | null)[]; changes: (number | null)[]; everyone: number };

function readMonth(scans: ScanStock[][], index: number): Month {
    const maps = scans.map(rows => new Map(rows.map(row => [String(row.ticker), row])));
    const changeOf = (row: ScanStock) => {
        const at = (month: number) => maps[month]?.get(String(row.ticker));
        const laters = scans.slice(index + 2, index + 2 + LATER_MONTHS).map((_, offset) => at(index + 2 + offset));
        return pastOutcome(row, at(index + 1), at(index - 1), laters).result;
    };
    const everyone = meanChange(scans[index].map(changeOf));
    if (everyone === null) throw new Error(`no comparable stocks in record ${index}`);
    const rows = sortList([...applyDiscovery(scans[index], 'KR', PROGRESSION_RECIPE)], DEFAULT_SORT, 'desc') as ScanStock[];
    const reached = conditions.map(({ id, most }) => {
        const levels = new Uint8Array(rows.length);
        for (let level = 1; level <= most; level++) {
            const kept = new Set(applyDiscovery(rows, 'KR', { ...PROGRESSION_RECIPE, build: { ...EMPTY_BUILD, [id]: level } }));
            rows.forEach((row, at) => { if (kept.has(row)) levels[at] = level; });
        }
        return levels;
    });
    const byRank = conditions.map(({ rank }) => {
        if (!rank) return null;
        const values = rows.map(row => rank.value(row) ?? 0), way = rank.better === 'low' ? 1 : -1;
        return Uint16Array.from(rows.keys()).sort((a, b) => (values[a] - values[b]) * way || a - b);
    });
    return { count: rows.length, reached, byRank, changes: rows.map(row => changeIn(changeOf(row))), everyone };
}

type Found = { build: number; count: number; stocks: Uint16Array; orders: (Uint16Array | null)[]; levels: number[] };

function eachBuild({ count, reached, byRank }: Month, visit: (found: Found) => void) {
    const buffers = conditions.map(() => [null, ...byRank].map((order, at) => at === 0 || order ? new Uint16Array(count) : null));
    const levels = conditions.map(() => 0);
    const keep = (from: Uint16Array, length: number, to: Uint16Array, passed: Uint8Array, level: number) => {
        let kept = 0;
        for (let at = 0; at < length; at++) if (passed[from[at]] >= level) to[kept++] = from[at];
        return kept;
    };
    const walk = (depth: number, build: number, stocks: Uint16Array, orders: (Uint16Array | null)[], length: number) => {
        if (depth === conditions.length) { visit({ build, count: length, stocks, orders, levels }); return; }
        const next = build * (conditions[depth].most + 1), [ownStocks, ...ownOrders] = buffers[depth];
        levels[depth] = 0;
        walk(depth + 1, next, stocks, orders.map((order, at) => at === depth ? null : order), length);
        for (let level = 1; level <= conditions[depth].most; level++) {
            const kept = keep(stocks, length, ownStocks!, reached[depth], level);
            if (kept < FEWEST_FOUND) break;
            levels[depth] = level;
            const narrowed = orders.map((order, at) => {
                if (!order) return null;
                keep(order, length, ownOrders[at]!, reached[depth], level);
                return ownOrders[at];
            });
            walk(depth + 1, next + level, ownStocks!, narrowed, kept);
        }
    };
    if (count >= FEWEST_FOUND) walk(0, 0, Uint16Array.from({ length: count }, (_, at) => at), byRank, count);
}

function topPicks({ count, stocks, orders, levels }: Found, scores: Float64Array, picks: Uint16Array) {
    const weight = orders.reduce((sum, order, at) => order ? sum + levels[at] : sum, 0);
    if (!weight) { for (let at = 0; at < Math.min(count, MOST_PICKS); at++) picks[at] = stocks[at]; return; }
    for (let at = 0; at < count; at++) scores[stocks[at]] = 0;
    orders.forEach((order, condition) => {
        if (!order) return;
        for (let at = 0; at < count; at++) scores[order[at]] += levels[condition] * (1 - at / (count - 1)) / weight;
    });
    let held = 0;
    for (let at = 0; at < count; at++) {
        const stock = stocks[at], score = scores[stock];
        if (held === MOST_PICKS && scores[picks[held - 1]] >= score) continue;
        let place = held < MOST_PICKS ? held++ : held - 1;
        for (; place > 0 && scores[picks[place - 1]] < score; place--) picks[place] = picks[place - 1];
        picks[place] = stock;
    }
}

function marksOf(values: Float64Array) {
    const sorted = values.toSorted();
    return Array.from({ length: MARK_STEPS + 1 }, (_, step) => {
        const at = (sorted.length - 1) * step / MARK_STEPS, below = Math.floor(at), above = Math.min(below + 1, sorted.length - 1);
        return Math.round((sorted[below] + (sorted[above] - sorted[below]) * (at - below)) * MARK_SCALE);
    });
}

export function buildRanks(names: string[], scans: ScanStock[][]): BuildRanks[] {
    const last = scans.length - 1;
    if (last < 1) throw new Error('at least two monthly records are needed');
    const months = Array.from({ length: last }, (_, index) => readMonth(scans, index));
    const filled = new Uint8Array(COMBINATIONS);
    for (const month of months) eachBuild(month, ({ build }) => { filled[build]++; });
    const lasting = filled.reduce((total, count) => count === last ? total + 1 : total, 0);
    const changes = PICK_SIZES.map(() => new Int32Array(lasting * last));

    months.forEach((month, index) => {
        const scores = new Float64Array(month.count), picks = new Uint16Array(MOST_PICKS);
        let position = 0;
        eachBuild(month, found => {
            if (filled[found.build] !== last) return;
            topPicks(found, scores, picks);
            let sum = 0, compared = 0, at = 0;
            PICK_SIZES.forEach((size, slot) => {
                for (; at < Math.min(size, found.count); at++) {
                    const change = month.changes[picks[at]];
                    if (change !== null) { sum += change; compared++; }
                }
                changes[slot][position * last + index] = compared ? Math.round(sum / compared * CHANGE_SCALE) : NO_CHANGE;
            });
            position++;
        });
    });

    const spans = months.flatMap((_, from) => [...new Set([from + 1, last])].map(to => ({ from, to })));
    return PICK_SIZES.map((size, slot) => {
        const distinct = new Map<string, number>();
        for (let position = 0; position < lasting; position++) {
            const run = changes[slot].subarray(position * last, (position + 1) * last);
            if (!run.includes(NO_CHANGE)) distinct.set(run.join(), position);
        }
        if (!distinct.size) throw new Error(`no builds to rank for ${size} picks`);
        const positions = [...distinct.values()];
        const periods = spans.map(({ from, to }) => ({
            from: names[from], to: names[to],
            everyone: months.slice(from, to).reduce((total, month) => total * (1 + month.everyone), 1) - 1,
            marks: marksOf(Float64Array.from(positions, position => {
                let total = 1;
                for (let month = from; month < to; month++) total *= 1 + changes[slot][position * last + month] / CHANGE_SCALE;
                return total - 1;
            })),
        }));
        return { size, builds: distinct.size, periods };
    });
}

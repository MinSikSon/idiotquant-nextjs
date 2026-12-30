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
const CHANGE_SCALE = 1e6, NO_CHANGE = -(2 ** 31), RUNS_AT_ONCE = 2 ** 15;

const conditions = RANKED_CONDITIONS.map(id => {
    const skill = PROGRESSION_SKILLS.find(entry => entry.id === id)!;
    return { id, most: skill.levels('KR').length, rank: skill.rank };
});

const BRANCH_DEPTH = conditions.findIndex(({ rank }) => rank);
export const BRANCHES = conditions.slice(0, BRANCH_DEPTH).reduce((total, { most }) => total * (most + 1), 1);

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

type Order = Uint16Array | null;
type View = { count: number; stocks: Uint16Array; orders: Order[] };

function branchWalker(months: Month[], visit: (views: View[], levels: number[]) => void) {
    const own = conditions.map((_, depth) => months.map(({ count, byRank }): View => ({
        count: 0, stocks: new Uint16Array(count), orders: byRank.map(order => order && new Uint16Array(count)),
    })));
    const levels = conditions.map(() => 0);
    const keep = (from: Uint16Array, length: number, to: Uint16Array, passed: Uint8Array, level: number) => {
        let kept = 0;
        for (let at = 0; at < length; at++) if (passed[from[at]] >= level) to[kept++] = from[at];
        return kept;
    };
    const narrow = (from: View, to: View, passed: Uint8Array, level: number, active: Order[]) => {
        to.count = keep(from.stocks, from.count, to.stocks, passed, level);
        if (to.count < FEWEST_FOUND) return false;
        for (let at = 0; at < active.length; at++) if (active[at]) keep(from.orders[at]!, from.count, to.orders[at]!, passed, level);
        return true;
    };
    const walk = (depth: number, views: View[]) => {
        if (depth === conditions.length) { visit(views, levels); return; }
        levels[depth] = 0;
        walk(depth + 1, views);
        for (let level = 1; level <= conditions[depth].most; level++) {
            levels[depth] = level;
            const narrowed = own[depth];
            const lasting = views.every((view, month) => narrow(view, narrowed[month], months[month].reached[depth], level,
                view.orders.map((order, at) => at < depth && !levels[at] ? null : order)));
            if (!lasting) break;
            walk(depth + 1, narrowed);
        }
        levels[depth] = 0;
    };
    const whole = months.map(({ count, byRank }): View => ({ count, stocks: Uint16Array.from({ length: count }, (_, at) => at), orders: byRank }));
    return (branch: number) => {
        let views = whole, rest = branch;
        if (views.some(({ count }) => count < FEWEST_FOUND)) return;
        for (let depth = 0; depth < BRANCH_DEPTH; depth++) {
            const level = rest % (conditions[depth].most + 1);
            rest = Math.floor(rest / (conditions[depth].most + 1));
            levels[depth] = level;
            if (!level) continue;
            const narrowed = own[depth];
            if (!views.every((view, month) => narrow(view, narrowed[month], months[month].reached[depth], level, view.orders))) return;
            views = narrowed;
        }
        walk(BRANCH_DEPTH, views);
    };
}

function topPicks({ count, stocks, orders }: View, levels: number[], scores: Float64Array, picks: Uint16Array) {
    let weight = 0;
    for (let at = 0; at < orders.length; at++) if (orders[at]) weight += levels[at];
    if (!weight) { for (let at = 0; at < Math.min(count, MOST_PICKS); at++) picks[at] = stocks[at]; return; }
    for (let at = 0; at < count; at++) scores[stocks[at]] = 0;
    for (let condition = 0; condition < orders.length; condition++) {
        const order = orders[condition], level = levels[condition];
        if (order && level) for (let at = 0; at < count; at++) scores[order[at]] += level * (1 - at / (count - 1)) / weight;
    }
    let held = 0;
    for (let at = 0; at < count; at++) {
        const stock = stocks[at], score = scores[stock];
        if (held === MOST_PICKS && scores[picks[held - 1]] >= score) continue;
        let place = held < MOST_PICKS ? held++ : held - 1;
        for (; place > 0 && scores[picks[place - 1]] < score; place--) picks[place] = picks[place - 1];
        picks[place] = stock;
    }
}

function distinctRuns(width: number) {
    let runs = new Int32Array(0), slots = new Int32Array(4096), size = 0;
    const slotOf = (source: Int32Array, start: number) => {
        let hash = 0;
        for (let at = 0; at < width; at++) hash = Math.imul(hash ^ source[start + at], 0x9e3779b1) ^ (hash >>> 15);
        hash ^= hash >>> 16;
        for (let slot = hash & (slots.length - 1); ; slot = (slot + 1) & (slots.length - 1)) {
            const kept = slots[slot] - 1;
            if (kept < 0) return slot;
            let same = 0;
            while (same < width && runs[kept * width + same] === source[start + same]) same++;
            if (same === width) return -1;
        }
    };
    const makeRoom = () => {
        if (size * width === runs.length) {
            const longer = new Int32Array(runs.length + width * RUNS_AT_ONCE);
            longer.set(runs);
            runs = longer;
        }
        if (size * 2 < slots.length) return;
        slots = new Int32Array(slots.length * 2);
        for (let run = 0; run < size; run++) slots[slotOf(runs, run * width)] = run + 1;
    };
    return {
        add(run: Int32Array) {
            if (slotOf(run, 0) < 0) return;
            makeRoom();
            runs.set(run, size * width);
            const slot = slotOf(run, 0);
            slots[slot] = ++size;
        },
        size: () => size,
        from: (start: number) => runs.slice(start * width, size * width),
        change: (run: number, month: number) => runs[run * width + month] / CHANGE_SCALE,
    };
}

function marksOf(values: Float64Array) {
    const sorted = values.toSorted();
    return Array.from({ length: MARK_STEPS + 1 }, (_, step) => {
        const at = (sorted.length - 1) * step / MARK_STEPS, below = Math.floor(at), above = Math.min(below + 1, sorted.length - 1);
        return Math.round((sorted[below] + (sorted[above] - sorted[below]) * (at - below)) * MARK_SCALE);
    });
}

export function rankWork(names: string[], scans: ScanStock[][]) {
    const last = scans.length - 1;
    if (last < 1) throw new Error('at least two monthly records are needed');
    const months = Array.from({ length: last }, (_, index) => readMonth(scans, index));
    const kept = PICK_SIZES.map(() => distinctRuns(last)), run = PICK_SIZES.map(() => new Int32Array(last));
    const scores = months.map(({ count }) => new Float64Array(count)), picks = new Uint16Array(MOST_PICKS);
    let cost = 0;
    const walk = branchWalker(months, (views, levels) => {
        for (let month = 0; month < last; month++) {
            const view = views[month], { changes } = months[month];
            cost += view.count;
            topPicks(view, levels, scores[month], picks);
            let sum = 0, compared = 0, at = 0;
            for (let slot = 0; slot < PICK_SIZES.length; slot++) {
                for (; at < Math.min(PICK_SIZES[slot], view.count); at++) {
                    const change = changes[picks[at]];
                    if (change !== null) { sum += change; compared++; }
                }
                run[slot][month] = compared ? Math.round(sum / compared * CHANGE_SCALE) : NO_CHANGE;
            }
        }
        for (let slot = 0; slot < PICK_SIZES.length; slot++) if (!run[slot].includes(NO_CHANGE)) kept[slot].add(run[slot]);
    });

    const spans = months.flatMap((_, from) => [...new Set([from + 1, last])].map(to => ({ from, to })));
    const ranks = (): BuildRanks[] => PICK_SIZES.map((size, slot) => {
        const builds = kept[slot].size();
        if (!builds) throw new Error(`no builds to rank for ${size} picks`);
        const periods = spans.map(({ from, to }) => ({
            from: names[from], to: names[to],
            everyone: months.slice(from, to).reduce((total, month) => total * (1 + month.everyone), 1) - 1,
            marks: marksOf(Float64Array.from({ length: builds }, (_, build) => {
                let total = 1;
                for (let month = from; month < to; month++) total *= 1 + kept[slot].change(build, month);
                return total - 1;
            })),
        }));
        return { size, builds, periods };
    });
    return {
        width: last,
        visit(branch: number) {
            const before = cost;
            walk(branch);
            return cost - before;
        },
        found: () => kept.map(({ size }) => size()),
        runsFrom: (slot: number, start: number) => kept[slot].from(start),
        restore(slot: number, runs: Int32Array) {
            for (let at = 0; at < runs.length; at += last) kept[slot].add(runs.subarray(at, at + last));
        },
        ranks,
    };
}

export type RankWork = ReturnType<typeof rankWork>;

export function buildRanks(names: string[], scans: ScanStock[][]): BuildRanks[] {
    const work = rankWork(names, scans);
    for (let branch = 0; branch < BRANCHES; branch++) work.visit(branch);
    return work.ranks();
}

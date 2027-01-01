export type ScanStock = Record<string, unknown>;
export type PastChange =
    | { kind: 'price' | 'restated'; change: number }
    | { kind: 'delisted'; change: -1 }
    | { kind: 'left'; change: 0 }
    | { kind: 'unclear' | 'gone' };
export type PastPrices = { was: number; now: number | null; converted: boolean };
export type PastPick = { ticker: string; name: string } & PastPrices & PastChange;
type Visit = { kind: 'visited'; found: number; picks: PastPick[]; everyone: number | null };
type Skip = { kind: 'skipped'; missing: string[] };
export type RecordedStop = { month: string; from: string; to: string } & (Visit | Skip);
export type PastStop = { month: string; from: string; to: string } & ((Visit & { average: number | null }) | Skip);
export type ComparedStop = Extract<PastStop, { kind: 'visited' }> & { average: number; everyone: number };
export type CurvePoint = { date: string; picks: number; everyone: number };

export type DailyIndex = { date: string; price: number };

export const PAST_MONTHS = 12;
export const PICK_SIZES = [3, 5, 10, 20, 30] as const;
export type PickSize = typeof PICK_SIZES[number];
export const MOST_PICKS = Math.max(...PICK_SIZES);
const WON_PER_CAP = 1e8;
const DERIVED_SHARE_ERROR = .03, RECORDED_SHARE_ERROR = .001;
const MERGED_BELOW = .9, SPLIT_FROM = 1.5;
const EVEN_MERGE_ERROR = .01, CANCELLED_ABOVE = .55, CANCELLED_PRICE_BELOW = 1.5;
const COLLAPSED_TO = .5, HALTED = '58';
export const LATER_MONTHS = 3;
const ROUNDING = .01;

export const scanDay = (row: ScanStock) => String(row.period_end_date ?? row.scan_date ?? '').replaceAll('-', '');
export const lastScanDay = (rows: ScanStock[]) => rows.reduce((last, row) => scanDay(row) > last ? scanDay(row) : last, '');
const shares = (row: ScanStock) => Number(row.lstn_stcn) || Number(row.market_cap) * WON_PER_CAP / Number(row.last_price);

export function pastChange(before: ScanStock, after: ScanStock | undefined): PastChange {
    if (!after || scanDay(after) <= scanDay(before)) return { kind: 'gone' };
    const price = Number(after.last_price) / Number(before.last_price), cap = Number(after.market_cap) / Number(before.market_cap), share = shares(after) / shares(before);
    if (![price, cap, share].every(ratio => Number.isFinite(ratio) && ratio > 0)) return { kind: 'gone' };
    const byPrice = { kind: 'price', change: price - 1 } as const;
    const restated = { kind: 'restated', change: cap - 1 } as const;
    const error = before.lstn_stcn && after.lstn_stcn ? RECORDED_SHARE_ERROR : DERIVED_SHARE_ERROR;
    if (Math.abs(share - 1) <= error || (share > MERGED_BELOW && share < SPLIT_FROM)) return byPrice;
    if (share <= MERGED_BELOW) {
        const joined = Math.round(1 / share);
        if (joined >= 2 && Math.abs(share * joined - 1) <= EVEN_MERGE_ERROR) return restated;
        if (share > CANCELLED_ABOVE) return price < CANCELLED_PRICE_BELOW ? byPrice : { kind: 'unclear' };
        const mergeFit = -Math.log(price) / Math.log(share);
        return mergeFit < .4 ? byPrice : mergeFit >= .7 && mergeFit <= 1.4 ? restated : { kind: 'unclear' };
    }
    const splitFit = -Math.log(price) / Math.log(share);
    return splitFit > .6 ? restated : splitFit < .4 ? byPrice : { kind: 'unclear' };
}

export function pastOutcome(before: ScanStock, after: ScanStock | undefined, previous: ScanStock | undefined, laters: (ScanStock | undefined)[]): { after: ScanStock | undefined; result: PastChange } {
    const result = pastChange(before, after);
    if (result.kind !== 'gone') return { after, result };
    const returned = laters.find(row => row && scanDay(row) > scanDay(before));
    if (returned) return { after: returned, result: pastChange(before, returned) };
    if (previous && Number(before.last_price) / Number(previous.last_price) <= COLLAPSED_TO) return { after: undefined, result: { kind: 'delisted', change: -1 } };
    if (!laters.length || before.stat_cls_code === HALTED) return { after: undefined, result };
    return { after: undefined, result: { kind: 'left', change: 0 } };
}

const atLatestShares = (row: ScanStock, latest: ScanStock | undefined) =>
    Number(row.last_price) * (latest && pastChange(row, latest).kind === 'restated' ? shares(row) / shares(latest) : 1);

export function pastPrices(before: ScanStock, after: ScanStock | undefined, latest: ScanStock | undefined): PastPrices {
    const result = pastChange(before, after), later = result.kind === 'gone' ? null : atLatestShares(after!, latest);
    const was = later !== null && 'change' in result ? later / (1 + result.change) : atLatestShares(before, latest);
    return { was: Math.round(was), now: later === null ? null : Math.round(later), converted: Math.abs(was / Number(before.last_price) - 1) > ROUNDING };
}

export const changeIn = (result: PastChange) => 'change' in result ? result.change : null;
export function fullBar(changes: (number | null)[]) {
    const [widest = 0, next = 0] = changes.map(change => Math.abs(change ?? 0)).sort((a, b) => b - a);
    return Math.max(.01, next && widest > next * 3 ? next * 1.6 : widest);
}

export function meanChange(results: PastChange[]) {
    const changes = results.map(changeIn).filter(change => change !== null);
    return changes.length ? changes.reduce((sum, change) => sum + change, 0) / changes.length : null;
}

export function holding(stop: RecordedStop, size: PickSize): PastStop {
    if (stop.kind === 'skipped') return stop;
    const picks = stop.picks.slice(0, size);
    return { ...stop, picks, average: meanChange(picks) };
}

export const isCompared = (stop: PastStop): stop is ComparedStop => stop.kind === 'visited' && stop.average !== null && stop.everyone !== null;

export function pastCurve(stops: PastStop[]): CurvePoint[][] {
    const runs: CurvePoint[][] = [];
    let picks = 1, everyone = 1, joined = false;
    for (const stop of stops) {
        if (!isCompared(stop)) { joined = false; continue; }
        if (!joined) runs.push([{ date: stop.from, picks: picks - 1, everyone: everyone - 1 }]);
        picks *= 1 + stop.average;
        everyone *= 1 + stop.everyone;
        runs.at(-1)!.push({ date: stop.to, picks: picks - 1, everyone: everyone - 1 });
        joined = true;
    }
    return runs;
}

const shown = (change: number) => Math.round(change * 1000);
export const aheadOf = (change: number, everyone: number) => (shown(change) - shown(everyone)) / 1000;
export const beatEveryone = ({ average, everyone }: ComparedStop) => aheadOf(average, everyone) > 0;

export function againstIndex(stops: RecordedStop[], closes: readonly DailyIndex[]): RecordedStop[] {
    const priceOn = (day: string) => closes.findLast(({ date }) => date.replaceAll('-', '') <= day)?.price;
    return stops.map(stop => {
        if (stop.kind === 'skipped') return stop;
        const was = priceOn(stop.from), now = priceOn(stop.to);
        return { ...stop, everyone: was && now ? now / was - 1 : null };
    });
}

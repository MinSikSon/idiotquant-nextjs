export const EXPEDITION_DAYS = 5;
export const EXPEDITION_XP = 40;

export type ExpeditionMarket = 'KR' | 'US';
export type ExpeditionPick = { market: ExpeditionMarket; ticker: string; name: string; row: Record<string, unknown> };
export type ExpeditionTrip = {
    departedAt: number;
    build: { code: string; view: ExpeditionMarket | 'both' };
    name: string;
    form: string;
    conditions: string[];
    picks: ExpeditionPick[];
};
export type DailyClose = { date: string; price: number };
export type PickPath = { key: string; pick: ExpeditionPick; base: number | null; closes: (number | null)[] };
export type ExpeditionPath = { dates: string[]; day: number; home: boolean; arrivedToday: boolean; picks: PickPath[] };
export type ExpeditionEvent =
    | { day: number; kind: 'out'; key: string; name: string; change: number | null; rules: string[] }
    | { day: number; kind: 'move'; key: string; name: string; move: number; change: number | null }
    | { day: number; kind: 'quiet' };

const HOUR = 3_600_000;
const SEOUL_OFFSET = 9 * HOUR;
const CLOSE_SETTLED = { KR: 16 * HOUR, US: 31 * HOUR };
const SEARCH_DAYS = 30;
const LEAD_DAYS = 14;
const NOTICEABLE = .0005;

export const pickKey = ({ market, ticker }: { market: string; ticker: string }) => `${market}:${ticker}`;
export const shiftDay = (date: string, days: number) => new Date(Date.parse(date) + days * 24 * HOUR).toISOString().slice(0, 10);
export const completedThrough = (market: ExpeditionMarket, now: number) =>
    new Date(now + SEOUL_OFFSET - CLOSE_SETTLED[market]).toISOString().slice(0, 10);

export function closeRange(market: ExpeditionMarket, departedAt: number, now: number) {
    const base = completedThrough(market, departedAt), through = completedThrough(market, now), limit = shiftDay(base, SEARCH_DAYS);
    return { from: shiftDay(base, -LEAD_DAYS), through: through < limit ? through : limit };
}

const closeAt = (closes: readonly DailyClose[], date: string) =>
    closes.reduce<DailyClose | null>((latest, close) => close.date <= date && (!latest || close.date > latest.date) ? close : latest, null)?.price ?? null;

export function followExpedition(trip: ExpeditionTrip, closes: ReadonlyMap<string, readonly DailyClose[]>, now: number): ExpeditionPath {
    const clock = trip.picks[0].market;
    const bases = { KR: completedThrough('KR', trip.departedAt), US: completedThrough('US', trip.departedAt) };
    const through = completedThrough(clock, now);
    const traded = [...new Set(trip.picks.filter(pick => pick.market === clock).flatMap(pick => (closes.get(pickKey(pick)) ?? []).map(close => close.date)))]
        .filter(date => date > bases[clock] && date <= through).sort();
    const dates = traded.slice(0, EXPEDITION_DAYS);
    const seenOn = (market: ExpeditionMarket, date: string) => {
        const seen = market === clock ? date : shiftDay(date, -1);
        return seen > bases[market] ? seen : bases[market];
    };
    return {
        dates, day: dates.length, home: dates.length === EXPEDITION_DAYS, arrivedToday: traded.length === EXPEDITION_DAYS,
        picks: trip.picks.map(pick => {
            const known = closes.get(pickKey(pick)) ?? [];
            return { key: pickKey(pick), pick, base: closeAt(known, bases[pick.market]), closes: dates.map(date => closeAt(known, seenOn(pick.market, date))) };
        }),
    };
}

const changeBetween = (from: number | null, to: number | null) => from && to ? to / from - 1 : null;
export const changeOf = ({ base, closes }: PickPath, day = closes.length) => changeBetween(base, day ? closes[day - 1] : base);

export function averageChange(changes: readonly (number | null)[]) {
    const known = changes.filter(change => change !== null);
    return known.length ? known.reduce((sum, change) => sum + change, 0) / known.length : null;
}

export function expeditionEvents(path: ExpeditionPath, brokenRules: (pick: ExpeditionPick, price: number) => string[] | null): ExpeditionEvent[] {
    const gone = new Set<string>();
    return path.dates.map((_, index): ExpeditionEvent => {
        const day = index + 1;
        const steps = path.picks.map(item => ({ ...item, before: index ? item.closes[index - 1] : item.base, after: item.closes[index] }));
        for (const item of steps) {
            if (gone.has(item.key) || !item.before || !item.after || brokenRules(item.pick, item.before)) continue;
            const rules = brokenRules(item.pick, item.after);
            if (!rules) continue;
            gone.add(item.key);
            return { day, kind: 'out', key: item.key, name: item.pick.name, change: changeOf(item, day), rules };
        }
        const [mover] = steps.flatMap(item => {
            const move = changeBetween(item.before, item.after);
            return move !== null && Math.abs(move) >= NOTICEABLE ? [{ item, move }] : [];
        }).sort((a, b) => Math.abs(b.move) - Math.abs(a.move));
        return mover ? { day, kind: 'move', key: mover.item.key, name: mover.item.pick.name, move: mover.move, change: changeOf(mover.item, day) } : { day, kind: 'quiet' };
    });
}

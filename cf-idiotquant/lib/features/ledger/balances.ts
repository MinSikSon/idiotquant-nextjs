
export interface BalanceItem {
    kind: "asset" | "liability";
    name: string;
    amount: number;
    rate: number | null;
}

export function balanceTotals(items: readonly BalanceItem[]) {
    return items.reduce((total, item) => {
        total[item.kind === "asset" ? "assets" : "liabilities"] += item.amount;
        return total;
    }, { assets: 0, liabilities: 0 });
}

export function balanceItems(balance: LedgerBalance | null): BalanceItem[] {
    if (!balance) return [];
    if (balance.items != null) return balance.items;
    const items: BalanceItem[] = [];
    if (balance.assets) items.push({ kind: "asset", name: "기존 자산", amount: balance.assets, rate: null });
    if (balance.liabilities) items.push({ kind: "liability", name: "기존 부채", amount: balance.liabilities, rate: null });
    return items;
}

export interface LedgerBalance {
    month: string;
    assets: number;
    liabilities: number;
    items?: BalanceItem[] | null;
    updated_by?: string | null;
    updated_by_name?: string | null;
    updated_at?: number | null;
}

export const netWorth = (b: Pick<LedgerBalance, "assets" | "liabilities">) =>
    b.assets - b.liabilities;

export interface BalancePoint {
    month: string;
    assets: number;
    liabilities: number;
    net: number;
    delta: number | null;
}

export function prevMonth(month: string): string {
    const [y, m] = month.split("-").map(Number);
    const d = m === 1 ? { y: y - 1, m: 12 } : { y, m: m - 1 };
    return `${d.y}-${String(d.m).padStart(2, "0")}`;
}

export function monthsBefore(month: string, n: number): string {
    let cur = month;
    for (let i = 0; i < n; i++) cur = prevMonth(cur);
    return cur;
}

export const BALANCE_RANGES = [
    { months: 12, label: "1년" },
    { months: 24, label: "2년" },
    { months: 36, label: "3년" },
] as const;

export const DEFAULT_BALANCE_RANGE = 12;

export const rangeStart = (month: string, months: number) =>
    monthsBefore(month, Math.max(1, months) - 1);

export function balancePoints(rows: readonly LedgerBalance[]): BalancePoint[] {
    const sorted = [...rows].sort((a, b) => a.month.localeCompare(b.month));
    const netByMonth = new Map(sorted.map(r => [r.month, netWorth(r)]));

    return sorted.map((r) => {
        const before = netByMonth.get(prevMonth(r.month));
        return {
            month: r.month,
            assets: r.assets,
            liabilities: r.liabilities,
            net: netWorth(r),
            delta: before === undefined ? null : netWorth(r) - before,
        };
    });
}

const sameItem = (a: Pick<BalanceItem, "kind" | "name">, b: Pick<BalanceItem, "kind" | "name">) =>
    a.kind === b.kind && a.name.trim() === b.name.trim();

export interface CarryChoice {
    item: BalanceItem;
    current: BalanceItem | null;
}

export function carryChoices(previous: readonly BalanceItem[], current: readonly BalanceItem[]) {
    const used = new Set<number>();
    const choices: CarryChoice[] = [];
    const same: BalanceItem[] = [];
    for (const item of previous) {
        const at = current.findIndex((c, i) => !used.has(i) && sameItem(c, item));
        if (at >= 0) used.add(at);
        const match = at >= 0 ? current[at]! : null;
        if (match && match.amount === item.amount && match.rate === item.rate) same.push(item);
        else choices.push({ item, current: match });
    }
    return { choices, same };
}

export function mergeByName<T extends Pick<BalanceItem, "kind" | "name">>(current: readonly T[], picked: readonly T[]): T[] {
    const next = [...current];
    const used = new Set<number>();
    for (const p of picked) {
        const at = next.findIndex((c, i) => !used.has(i) && sameItem(c, p));
        if (at >= 0) { next[at] = p; used.add(at); }
        else { next.push(p); used.add(next.length - 1); }
    }
    return next;
}

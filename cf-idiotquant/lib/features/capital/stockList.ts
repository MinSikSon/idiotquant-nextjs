import type { StockGroup } from "./capitalSlice";

export type ListedStock = { ticker: string; name: string };

export const stockListText = (heading: string, stocks: readonly ListedStock[], footer: string) =>
    [heading, "", ...stocks.map(({ ticker, name }, index) => `${index + 1}. ${name} (${ticker})`), "", footer].join("\n");

const HEADING = /^\s*\[(.+?)\].*?(\d{4}-\d{2}-\d{2})/;
const STOCK_LINE = /^\s*(?:\d+\.\s+)?(.+?)\s*\(([A-Z0-9][A-Z0-9./-]{0,11})\)\s*$/;
const KR_TICKER = /^\d[A-Z0-9]{5}$/;

export function readStockList(text: string, country: "KR" | "US") {
    const stocks = new Map<string, ListedStock>();
    for (const line of text.split(/\r?\n/)) {
        const [, name, ticker] = line.match(STOCK_LINE) ?? [];
        if (ticker && KR_TICKER.test(ticker) === (country === "KR")) stocks.set(ticker, { ticker, name });
    }
    const [, strategy, date] = text.match(HEADING) ?? [];
    return { strategy, date, stocks: [...stocks.values()] };
}

export function defaultGroupName(date: string, strategy: string, taken: readonly string[]) {
    const base = `${date}_${strategy}`.normalize("NFC").replace(/[^\p{L}\p{N}-]+/gu, "_").replace(/^_|_$/g, "");
    let name = base;
    for (let copy = 2; taken.includes(name); copy++) name = `${base}_${copy}`;
    return name;
}

type CapitalReply = { groups?: StockGroup[] };

export async function createPausedGroup({ create, pause, fill }: {
    create: () => Promise<CapitalReply>;
    pause: (groupId: string) => Promise<CapitalReply>;
    fill: (groupId: string) => Promise<unknown>;
}, knownGroups: readonly StockGroup[]) {
    const known = new Set(knownGroups.map(group => group.id));
    const created = (await create()).groups?.findLast(group => !known.has(group.id));
    if (!created) throw new Error();
    const paused = (await pause(created.id)).groups?.find(group => group.id === created.id);
    if (paused?.is_trading_active !== false) throw new Error();
    await fill(created.id);
}

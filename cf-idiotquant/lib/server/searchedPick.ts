import { analysisConclusion } from "@/lib/research/analysisConclusion";
import { newsletterMarketBase } from "@/lib/server/newsletterMarket";
import { krStockCode, krStockDisplayName } from "@/lib/utils/krStockNames";
import { parseStockKey, scanPath, scanSnapshot } from "@/lib/utils/newsletterValuation";

/** 잠긴 회원이 검색한 종목. 적정가는 매일 스캔한 종가로 계산하고, 스캔이 없으면 scan 이 null 이다. */
export type SearchedPick = {
    ticker: string; name: string; us: boolean;
    scan: { date: string; price: number; fair: number | null } | null;
};

export async function readSearchedPick(query: string, locale: string): Promise<SearchedPick | null> {
    const value = query.trim();
    const code = krStockCode(value);
    const stock = parseStockKey(code ? `KR:${code}` : `US:${value.toUpperCase()}`);
    if (!stock) return null;
    const scan = await loadScan(stock);
    const name = scan?.name ?? (code && value !== code ? value : stock.ticker);
    return {
        ticker: stock.ticker,
        name: stock.market === "KR" ? krStockDisplayName(stock.ticker, name, locale) : name,
        us: stock.market === "US",
        scan: scan && { date: scan.date, price: scan.price, fair: scan.fair },
    };
}

async function loadScan(stock: { market: "KR" | "US"; ticker: string }) {
    const base = newsletterMarketBase();
    if (!base) return null;
    try {
        const response = await fetch(base + scanPath(stock, "latest"), {
            cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(8000),
        });
        if (!response.ok) return null;
        const payload = await response.json();
        const snapshot = payload?.success === true && Array.isArray(payload.data) && payload.data[0]
            ? scanSnapshot(payload.data[0], stock) : null;
        if (!snapshot) return null;
        const conclusion = analysisConclusion(snapshot.models.map(model => ({ type: model.label, targetPrice: model.targetPrice })), snapshot.price);
        return { date: snapshot.date, name: snapshot.name, price: snapshot.price, fair: conclusion?.median ?? null };
    } catch {
        return null;
    }
}

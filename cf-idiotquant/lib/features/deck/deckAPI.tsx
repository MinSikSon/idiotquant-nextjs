
export interface DeckCardSnapshot {
    ticker: string;
    name: string;
    market_cap: number;
    last_price: number;
    ncav_ratio: number;
    pbr: number;
    per: number;
    eps: number;
    bps: number;
    tone?: string;
}

async function deckRequest(subUrl: string, method = "GET", body?: object) {
    try {
        const res = await fetch(`/api/proxy${subUrl}`, {
            method,
            credentials: "include",
            headers: { "content-type": "application/json" },
            ...(body ? { body: JSON.stringify(body) } : {}),
        });
        const text = await res.text();
        let json: any = null;
        try { json = text ? JSON.parse(text) : null; } catch {  }
        if (!res.ok || !json || typeof json !== "object") {
            return { success: false, status: res.status, error: json?.error ?? (text ? text.slice(0, 100) : `HTTP ${res.status}`) };
        }
        return json;
    } catch {
        return { success: false, status: 0, error: "네트워크 오류" };
    }
}

export const getDeck = () => deckRequest("/user/deck");

export const addDeckCard = (card: DeckCardSnapshot) =>
    deckRequest("/user/deck", "POST", { ticker: card.ticker, name: card.name, card });

export const getWallet = () => deckRequest("/user/wallet");

export const convertDupes = (ticker: string, amount: number, tone: string) =>
    deckRequest("/user/wallet", "POST", { action: "convert", ticker, amount, tone });

export const spendCoins = (cost: number) =>
    deckRequest("/user/wallet", "POST", { action: "spend", cost });

export const syncBestStreak = (streak: number) =>
    deckRequest("/user/wallet", "POST", { action: "syncBest", streak });

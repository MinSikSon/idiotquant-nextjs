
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
    tone?: string; // 저평가 등급 톤 — 지갑 중복 카드 전환 시 코인 가치 조회용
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
        try { json = text ? JSON.parse(text) : null; } catch { /* 비 JSON 응답(예: 404 HTML) */ }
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

// 중복 카드(count-1장까지) 코인 전환. gained: 획득 코인, remaining: 전환 후 개수
// tone: 현재 등급(코인 가치 조회용) — 서버 저장분(card_json.tone)이 옛 카드라 없을 수 있어 매번 최신값을 함께 보낸다.
export const convertDupes = (ticker: string, amount: number, tone: string) =>
    deckRequest("/user/wallet", "POST", { action: "convert", ticker, amount, tone });

export const spendCoins = (cost: number) =>
    deckRequest("/user/wallet", "POST", { action: "spend", cost });

// 최고 연승 기록 기기 간 동기화 (서버는 MAX(기존값, streak)로 갱신)
export const syncBestStreak = (streak: number) =>
    deckRequest("/user/wallet", "POST", { action: "syncBest", streak });

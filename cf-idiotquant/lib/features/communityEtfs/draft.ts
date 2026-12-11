import type { CommunityEtfDescription, CommunityEtfDraft, EtfMarket } from "./api";
import { featureTextSync } from "@/lib/features/featureText";

const DRAFT_KEY = "idiotquant:community-etf-draft:v1";
const DRAFT_CHANGED = "idiotquant:community-etf-draft-changed";
export const ETF_HOLDING_LIMIT = 20;

type SavedEtfDraft = CommunityEtfDraft & { description?: CommunityEtfDescription };

let previousRaw: string | null | undefined;
let previousDraft: SavedEtfDraft | null = null;

export function readEtfDraft(): SavedEtfDraft | null {
    try {
        const raw = sessionStorage.getItem(DRAFT_KEY);
        if (raw === previousRaw) return previousDraft;
        const draft = JSON.parse(raw ?? "null");
        previousRaw = raw;
        previousDraft = (draft?.market === "KR" || draft?.market === "US") && Array.isArray(draft.holdings) ? draft : null;
        return previousDraft;
    } catch { /* 이전에 저장된 종목이 없으면 빈 초안에서 시작한다. */ }
    return null;
}

export function subscribeToEtfDraft(listener: () => void) {
    window.addEventListener(DRAFT_CHANGED, listener);
    window.addEventListener("storage", listener);
    return () => {
        window.removeEventListener(DRAFT_CHANGED, listener);
        window.removeEventListener("storage", listener);
    };
}

export function writeEtfDraft(draft: SavedEtfDraft | null) {
    if (draft?.holdings.length) sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    else sessionStorage.removeItem(DRAFT_KEY);
    window.dispatchEvent(new Event(DRAFT_CHANGED));
}

export function addEtfHoldings(selection: CommunityEtfDraft) {
    const draft = readEtfDraft();
    if (draft?.holdings.length && draft.market !== selection.market) {
        throw new Error(featureTextSync("errors.etfMarket", { market: featureTextSync(`markets.${draft.market === "US" ? "US" : "KR"}`) }));
    }
    const holdings = new Map(draft?.holdings.map(holding => [holding.ticker.trim().toUpperCase(), holding]));
    for (const holding of selection.holdings) {
        const ticker = holding.ticker.trim().toUpperCase();
        if (!holdings.has(ticker)) holdings.set(ticker, { ...holding, ticker });
    }
    if (holdings.size > ETF_HOLDING_LIMIT) {
        throw new Error(featureTextSync("errors.etfLimit", { limit: ETF_HOLDING_LIMIT }));
    }
    const next = { ...draft, market: selection.market, holdings: [...holdings.values()] };
    writeEtfDraft(next);
    return next;
}

export function etfPickerHref(market?: EtfMarket) {
    return `/screener?createEtf=1${market ? `&country=${market}` : ""}`;
}

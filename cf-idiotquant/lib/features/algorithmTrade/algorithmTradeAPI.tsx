
import { AdditionalHeaders } from "../koreaInvestment/koreaInvestmentAPI";
import { apiRequest } from "../apiRequest";
import { createPublicRequestCache } from "@/lib/utils/publicRequestCache";
import { featureText } from "@/lib/features/featureText";

const reuseDailyList = createPublicRequestCache<any>();

export const getCapitalToken: any = async () => {
    const subUrl = `/algorithm/trade/kr/capital/token`;
    const additionalHeaders: AdditionalHeaders = {
    }
    return getAlgorithmTradeRequest(subUrl, additionalHeaders);
}

export const getKrPurchaseLogLatest: any = async (key?: any) => {
    const subUrl = `/algorithm/trade/kr/purchase/log/latest?kakao-id=${key}`;
    const additionalHeaders: AdditionalHeaders = {
    }
    return getAlgorithmTradeRequest(subUrl, additionalHeaders);
}

export const getUsPurchaseLogLatest: any = async (key?: any) => {
    const subUrl = `/algorithm/trade/us/purchase/log/latest?kakao-id=${key}`;
    const additionalHeaders: AdditionalHeaders = {
    }
    return getAlgorithmTradeRequest(subUrl, additionalHeaders);
}


export const getUsCapitalToken: any = async () => {
    const subUrl = `/algorithm/trade/us/capital/token`;
    const additionalHeaders: AdditionalHeaders = {
    }
    return getAlgorithmTradeRequest(subUrl, additionalHeaders);
}

export const getQuantRule: any = async () => {
    const subUrl = `/algorithm/trade/quant-rule`;
    const additionalHeaders: AdditionalHeaders = {
    }
    return getAlgorithmTradeRequest(subUrl, additionalHeaders);
}
export const getQuantRuleDesc: any = async () => {
    const subUrl = `/algorithm/trade/quant-rule-desc`;
    const additionalHeaders: AdditionalHeaders = {
    }
    return getAlgorithmTradeRequest(subUrl, additionalHeaders);
}

/**
 * 발굴 목록.
 *
 * `limit` 은 화면이 실제로 그리는 만큼만 받으라고 있는 값이다. 기본 2,500 은 스크리너처럼
 * 목록 전체를 클라이언트에서 거르고 정렬하는 화면을 위한 것이고, 미리보기만 그리는 화면은
 * 훨씬 작은 값을 준다 — 한 행이 570바이트라 2,400행이면 압축 전 1.3MB 다.
 *
 * 몇 개가 조건에 맞았는지는 목록 길이가 아니라 응답의 `meta.matched` 로 읽는다.
 */
export const getScanDailyList: any = async (date?: string, strategy?: string, limit = 2500, country: "KR" | "US" = "KR", preview = false, force = false) => {
    const dateParam = date ?? "latest";
    const strategyParam = strategy ?? "all";
    const subUrl = preview
        ? `/scan/daily?country=${country}&date=${encodeURIComponent(dateParam)}&preview=per20`
        : `/scan/daily?date=${encodeURIComponent(dateParam)}&strategy=${strategyParam}&limit=${limit}&sort=ncav_ratio&order=desc&country=${country}`;
    return reuseDailyList(subUrl, async () => {
        const result = await getAlgorithmTradeRequest(subUrl);
        if (result?.success === false) throw new Error(result.error ?? "API error");
        if (!Array.isArray(result?.data)) throw new Error(await featureText("errors.scanListRead"));
        if (preview && result?.meta?.preview !== "per20") throw new Error(await featureText("errors.previewUpdate"));
        return result;
    }, force);
}

export const getScanDailyDates: any = async (country?: "KR" | "US") => {
    const subUrl = `/scan/daily/dates${country ? `?country=${country}` : ""}`;
    return getAlgorithmTradeRequest(subUrl);
}

export const getScanWeeklyPeriods = (country: "KR" | "US") =>
    getAlgorithmTradeRequest(`/scan/archive?period_type=weekly&country=${country}&limit=100`);

export const getScanWeeklyList = async (period: string, country: "KR" | "US") => {
    const data: any[] = [];
    for (let offset = 0; ; offset += 500) {
        const result = await getAlgorithmTradeRequest(
            `/scan/archive?period_type=weekly&country=${country}&period=${encodeURIComponent(period)}&strategy=all&limit=500&offset=${offset}`
        );
        if (result?.success === false) return result;
        if (result?.meta?.offset !== offset) return { success: false, error: await featureText("errors.weeklyPending") };
        const page: any[] = result?.data ?? [];
        data.push(...page);
        if (page.length < 500) break;
    }
    return { success: true, data, meta: { country, scanDate: period, total: data.length, matched: data.length } };
}

export const checkScanDailyDate: any = async (date: string) => {
    const subUrl = `/scan/daily?date=${encodeURIComponent(date)}&strategy=all&limit=1`;
    return getAlgorithmTradeRequest(subUrl);
}

export const getScanDailyByTicker = async (ticker: string, limit = 30) =>
    getAlgorithmTradeRequest(`/scan/daily/ticker/${encodeURIComponent(ticker)}?limit=${limit}`);

export const getScanDailyAll = async (date: string) =>
    getAlgorithmTradeRequest(`/scan/daily?date=${encodeURIComponent(date)}&strategy=all&limit=2500`);

export const getPortfolioSimulation = async (startDate: string, strategy: string) =>
    getAlgorithmTradeRequest(`/scan/portfolio?start_date=${encodeURIComponent(startDate)}&strategy=${encodeURIComponent(strategy)}`);

export const getPortfolioOverview = async (strategy: string) =>
    getAlgorithmTradeRequest(`/scan/portfolio/overview?strategy=${encodeURIComponent(strategy)}`);

async function getAlgorithmTradeRequest(subUrl: string, additionalHeaders?: AdditionalHeaders) {
    return apiRequest(subUrl, { headers: additionalHeaders as Record<string, string> | undefined });
}

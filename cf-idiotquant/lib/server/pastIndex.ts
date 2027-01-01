import { PAST_MONTHS, type DailyIndex } from "@/lib/pastTrip";
import { newsletterMarketBase } from "@/lib/server/newsletterMarket";
import { sharedRows } from "@/lib/server/sharedRows";
import { historyQuotes } from "@/lib/utils/newsletterHistory";

const KOSPI_ETF = "226490";
const DAY = 86_400_000, KOREA_AHEAD = 9 * 3_600_000;
const DAYS_PER_CALL = 95;
const DAYS_BACK = (PAST_MONTHS + 2) * 31;
const KEEP_SECONDS = 60 * 60;

const dayOf = (time: number) => new Date(time).toISOString().slice(0, 10);

export function indexRanges(now: number) {
    const last = now + KOREA_AHEAD;
    return Array.from({ length: Math.ceil(DAYS_BACK / DAYS_PER_CALL) }, (_, index) => {
        const through = last - index * DAYS_PER_CALL * DAY;
        return { from: dayOf(through - (DAYS_PER_CALL - 1) * DAY), through: dayOf(through) };
    }).reverse();
}

async function loadRange({ from, through }: { from: string; through: string }): Promise<DailyIndex[]> {
    const query = new URLSearchParams({ PDNO: KOSPI_ETF, FID_INPUT_DATE_1: from.replaceAll("-", ""), FID_INPUT_DATE_2: through.replaceAll("-", "") });
    const response = await fetch(`${newsletterMarketBase()}/uapi/domestic-stock/v1/quotations/inquire-daily-itemchartprice?${query}`, { cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(8000) });
    const payload = response.ok ? await response.json() : null;
    if (payload?.rt_cd !== "0" || !Array.isArray(payload.output2)) throw new Error("past_index_unavailable");
    return historyQuotes(payload.output2, "KR", through);
}

export const pastIndex = (now: number) => sharedRows("past-index-kospi", KEEP_SECONDS, async () => (await Promise.all(indexRanges(now).map(loadRange))).flat());

type DollarObservation = { date: string; rate: number };
export const dollarSources = {
    fred: { name: "FRED", url: "https://fred.stlouisfed.org/series/DEXKOUS" },
    fed: { name: "미 연준 H.10", url: "https://www.federalreserve.gov/releases/h10/hist/dat00_ko.htm" }, // i18n-ignore name 은 화면에서 home.fed 로 바꿔 쓰고, 이 값은 원문 출처명
} as const;

type DollarRates = DollarObservation & {
    previousRate?: number;
    average: number;
    startDate: string;
    source: keyof typeof dollarSources;
    saved?: true;
};

const savedDollarRates: DollarRates = {
    source: "fed",
    date: "2026-11-27",
    startDate: "2023-11-27",
    rate: 1332.74,
    average: 1404.0179433962264,
    saved: true,
};
type GoldPrice = { date: string; price: number };

function threeYearsBefore(date: Date): Date {
    const start = new Date(date);
    const month = start.getUTCMonth();
    start.setUTCFullYear(start.getUTCFullYear() - 3);
    if (start.getUTCMonth() !== month) start.setUTCDate(0);
    return start;
}

function parseFredRates(csv: string): DollarObservation[] {
    const [header, ...rows] = csv.trim().split(/\r?\n/);
    if (header !== "observation_date,DEXKOUS") return [];

    const observations: DollarObservation[] = [];
    for (const row of rows) {
        const [date, value] = row.split(",");
        const rate = Number(value);
        if (/^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(rate) && rate > 0) {
            observations.push({ date, rate });
        }
    }
    return observations;
}

function parseFedRates(html: string): DollarObservation[] {
    const months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
    const rows = html.matchAll(/<th[^>]*>\s*(\d{2})-([A-Z]{3})-(\d{2})\s*<\/th>\s*<td[^>]*>\s*(\d+(?:\.\d+)?)\s*<\/td>/g);
    const observations: DollarObservation[] = [];
    for (const [, day, month, year, value] of rows) {
        const monthNumber = months.indexOf(month) + 1;
        const rate = Number(value);
        if (monthNumber === 0 || !Number.isFinite(rate) || rate <= 0) continue;

        const century = Number(year) >= 81 ? "19" : "20";
        const date = `${century}${year}-${String(monthNumber).padStart(2, "0")}-${day}`;
        observations.push({ date, rate });
    }
    return observations;
}

function summarizeDollarRates(observations: DollarObservation[], source: DollarRates["source"]): DollarRates | null {
    const latest = observations.at(-1);
    if (!latest) return null;
    const previous = observations.at(-2);

    const start = threeYearsBefore(new Date(latest.date));
    const startDate = start.toISOString().slice(0, 10);
    if (observations[0].date > startDate) return null;

    const period = observations.filter(({ date }) => date >= startDate);
    const average = period.reduce((sum, { rate }) => sum + rate, 0) / period.length;
    return { ...latest, ...(previous && { previousRate: previous.rate }), average, startDate, source };
}

async function fetchDollarRates(
    url: URL | string,
    parse: (text: string) => DollarObservation[],
    source: DollarRates["source"],
): Promise<DollarRates | null> {
    try {
        const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(4000) });
        return response.ok ? summarizeDollarRates(parse(await response.text()), source) : null;
    } catch {
        return null;
    }
}

export async function getDollarRates(): Promise<DollarRates> {
    const start = threeYearsBefore(new Date());
    start.setUTCDate(start.getUTCDate() - 62);
    const url = new URL("https://fred.stlouisfed.org/graph/fredgraph.csv");
    url.searchParams.set("id", "DEXKOUS");
    url.searchParams.set("cosd", start.toISOString().slice(0, 10));

    return await fetchDollarRates(url, parseFredRates, "fred")
        ?? await fetchDollarRates(dollarSources.fed.url, parseFedRates, "fed")
        ?? savedDollarRates;
}

export async function getGoldPrice(): Promise<GoldPrice | null> {
    try {
        const response = await fetch("https://api.gold-api.com/price/XAU", {
            cache: "no-store",
            signal: AbortSignal.timeout(4000),
        });
        if (!response.ok) return null;

        const { symbol, currency, price, updatedAt } = await response.json();
        if (symbol !== "XAU" || currency !== "USD" || typeof price !== "number" || !Number.isFinite(price) || price <= 0) return null;
        if (typeof updatedAt !== "string" || !Number.isFinite(Date.parse(updatedAt))) return null;

        return { date: updatedAt, price };
    } catch {
        return null;
    }
}

type DollarObservation = { date: string; rate: number };
export const dollarSources = {
    fred: { name: "FRED", url: "https://fred.stlouisfed.org/series/DEXKOUS" },
    fed: { name: "미 연준 H.10", url: "https://www.federalreserve.gov/releases/h10/hist/dat00_ko.htm" },
} as const;

export type DollarRates = DollarObservation & {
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

function parseFredSeries(csv: string, id: string): DollarObservation[] {
    const [header, ...rows] = csv.trim().split(/\r?\n/);
    if (header !== `observation_date,${id}`) return [];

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

    return await fetchDollarRates(url, (csv) => parseFredSeries(csv, "DEXKOUS"), "fred")
        ?? await fetchDollarRates(dollarSources.fed.url, parseFedRates, "fed")
        ?? savedDollarRates;
}

export type DollarHistory = { daily: DollarObservation[]; monthly: DollarObservation[] };

function summarizeDollarHistory(observations: DollarObservation[]): DollarHistory | null {
    const latest = observations.at(-1);
    if (!latest) return null;
    const startDate = threeYearsBefore(new Date(latest.date)).toISOString().slice(0, 10);
    const months = new Map<string, number[]>();
    for (const { date, rate } of observations) {
        const month = date.slice(0, 7);
        const rates = months.get(month);
        if (rates) rates.push(rate);
        else months.set(month, [rate]);
    }
    return {
        daily: observations.filter(({ date }) => date >= startDate),
        monthly: [...months].map(([date, rates]) => ({ date, rate: rates.reduce((sum, rate) => sum + rate, 0) / rates.length })),
    };
}

async function fetchDollarHistory(url: string, parse: (text: string) => DollarObservation[]): Promise<DollarHistory | null> {
    try {
        const response = await fetch(url, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(6000) });
        return response.ok ? summarizeDollarHistory(parse(await response.text()).filter(({ date }) => date >= "2003-01-01")) : null;
    } catch {
        return null;
    }
}

export async function getDollarHistory(): Promise<DollarHistory> {
    return await fetchDollarHistory(dollarSources.fed.url, parseFedRates)
        ?? await fetchDollarHistory("https://fred.stlouisfed.org/graph/fredgraph.csv?id=DEXKOUS&cosd=2003-01-01", (csv) => parseFredSeries(csv, "DEXKOUS"))
        ?? { daily: [], monthly: [] };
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

type MoneyLevel = { month: string; amount: number };
export type MoneyGrowth = MoneyLevel & { yoy: number };
export type MoneySupply = { kr: MoneyGrowth[]; us: MoneyGrowth[] };

const growth = new Intl.NumberFormat("ko-KR", { minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: "exceptZero" });

export function formatGrowth(yoy: number) {
    return `${growth.format(yoy)}%`;
}

function yearOnYear(levels: MoneyLevel[]): MoneyGrowth[] {
    const amounts = new Map(levels.map(({ month, amount }) => [month, amount]));
    return levels.flatMap(({ month, amount }) => {
        const before = amounts.get(`${Number(month.slice(0, 4)) - 1}${month.slice(4)}`);
        return before ? [{ month, amount, yoy: (amount / before - 1) * 100 }] : [];
    });
}

async function fetchMoneyLevels(url: string, parse: (text: string) => MoneyLevel[]): Promise<MoneyGrowth[]> {
    try {
        const response = await fetch(url, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(4000) });
        return response.ok ? yearOnYear(parse(await response.text())) : [];
    } catch {
        return [];
    }
}

function parseEcosMoney(text: string): MoneyLevel[] {
    const rows: unknown = JSON.parse(text)?.StatisticSearch?.row;
    if (!Array.isArray(rows)) return [];
    return rows.flatMap(({ TIME, DATA_VALUE }) => {
        const amount = Number(DATA_VALUE);
        return /^\d{6}$/.test(TIME) && Number.isFinite(amount) && amount > 0
            ? [{ month: `${TIME.slice(0, 4)}-${TIME.slice(4)}`, amount }]
            : [];
    });
}

export const fedMoneyUrl = "https://www.federalreserve.gov/datadownload/Output.aspx?rel=H6&series=798e2796917702a5f8423426ba7e6b42&lastobs=300&from=&to=&filetype=csv&label=include&layout=seriescolumn&type=package";

function parseFedMoney(csv: string): MoneyLevel[] {
    const rows = csv.trim().split(/\r?\n/).map((row) => row.split(",").map((cell) => cell.replaceAll('"', "").trim()));
    const column = rows.find(([first]) => first === "Time Period")?.indexOf("M2.M") ?? -1;
    if (column < 1) return [];
    return rows.flatMap((row) => {
        const amount = Number(row[column]);
        return /^\d{4}-\d{2}$/.test(row[0]) && row[column] && Number.isFinite(amount) && amount > 0
            ? [{ month: row[0], amount }]
            : [];
    });
}

export async function getMoneySupply(): Promise<MoneySupply> {
    const key = process.env.ECOS_API_KEY;
    const end = new Date().toISOString().slice(0, 7).replace("-", "");
    const [kr, us] = await Promise.all([
        key
            ? fetchMoneyLevels(`https://ecos.bok.or.kr/api/StatisticSearch/${encodeURIComponent(key)}/json/kr/1/1000/161Y006/M/200310/${end}/BBHA00`, parseEcosMoney)
            : [],
        fetchMoneyLevels(fedMoneyUrl, parseFedMoney),
    ]);
    return { kr, us };
}

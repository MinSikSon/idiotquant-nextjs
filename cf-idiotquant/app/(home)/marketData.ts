type DollarObservation = { date: string; rate: number };
type DollarRates = DollarObservation & { average: number; startDate: string };
type GoldPrice = { date: string; price: number };

function threeYearsBefore(date: Date): Date {
    const start = new Date(date);
    const month = start.getUTCMonth();
    start.setUTCFullYear(start.getUTCFullYear() - 3);
    if (start.getUTCMonth() !== month) start.setUTCDate(0);
    return start;
}

function parseDollarRates(csv: string): DollarRates | null {
    const [header, ...rows] = csv.trim().split(/\r?\n/);
    if (header !== "observation_date,DEXKOUS") return null;

    const observations: DollarObservation[] = [];
    for (const row of rows) {
        const [date, value] = row.split(",");
        const rate = Number(value);
        if (/^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(rate) && rate > 0) {
            observations.push({ date, rate });
        }
    }
    const latest = observations.at(-1);
    if (!latest) return null;

    const start = threeYearsBefore(new Date(latest.date));
    const startDate = start.toISOString().slice(0, 10);
    if (observations[0].date > startDate) return null;

    const period = observations.filter(({ date }) => date >= startDate);
    const average = period.reduce((sum, { rate }) => sum + rate, 0) / period.length;
    return { ...latest, average, startDate };
}

export async function getDollarRates(): Promise<DollarRates | null> {
    const start = threeYearsBefore(new Date());
    start.setUTCDate(start.getUTCDate() - 62);
    const url = new URL("https://fred.stlouisfed.org/graph/fredgraph.csv");
    url.searchParams.set("id", "DEXKOUS");
    url.searchParams.set("cosd", start.toISOString().slice(0, 10));

    try {
        const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(4000) });
        return response.ok ? parseDollarRates(await response.text()) : null;
    } catch {
        return null;
    }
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

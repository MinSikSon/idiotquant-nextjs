import { scanMarketCap, scanTradingAmount } from "@/lib/utils/scanFinancials";
import { LOW_TR_AMT_EOK } from "@/lib/utils/stockRisk";

export function screenerRisks(item: Record<string, any>, country: "KR" | "US" = item.country === "US" ? "US" : "KR") {
    const headquarters = String(item.headquarters_country ?? "").trim().toUpperCase();
    const cap = scanMarketCap(item, country);
    const chinese = ["CN", "CHN", "CHINA", "中国", "중국", "HK", "HKG", "HONG KONG", "香港", "홍콩"].includes(headquarters);
    const china = country !== "US" ? false : !headquarters ? null : chinese;
    const chinaSmall = country !== "US" ? false
        : !headquarters || cap <= 0 ? null
        : chinese && cap < 300;
    const amount = typeof item.acml_tr_pbmn === "string" && !item.acml_tr_pbmn.trim()
        ? null : scanTradingAmount(item, country);
    const lowLiquidity = amount === null || amount < 0 ? null : amount < (country === "US" ? 0.1 : LOW_TR_AMT_EOK);

    const history = Array.isArray(item.operating_cash_flow_history) ? item.operating_cash_flow_history : [];
    const years = new Map<number, number>();
    for (const row of history) {
        if (!row || row.value === null || row.value === undefined || String(row.value).trim() === "") continue;
        const year = Number(row.fiscal_year);
        const value = Number(row.value);
        if (Number.isInteger(year) && year > 1900 && Number.isFinite(value)) years.set(year, value);
    }
    const latest = Math.max(...years.keys());
    const scanYear = Number(String(item.scan_date ?? "").slice(0, 4));
    const values = [latest, latest - 1, latest - 2].map(year => years.get(year));
    const cashBurn = !scanYear || latest > scanYear || latest < scanYear - 2 || values.some(value => value === undefined)
        ? null : values.every(value => value! < 0);
    return { china, chinaSmall, lowLiquidity, cashBurn };
}

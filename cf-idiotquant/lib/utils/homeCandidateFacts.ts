import { financialFreshness, scanFinancialPeriods } from "./financialFreshness";
import { isValuationEligible } from "./stockValuationEligibility";
import type { HomeStock } from "./homeStockPreview";
import { koTranslate, type Translate } from "@/lib/utils/libText";

// 문구는 사전 utilsText.* 에 있다. 화면은 useTranslations("utilsText") 를 마지막 인자로 넘기고, 넘기지 않으면 한국어다.
const ko = koTranslate("utilsText");

const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

/** 첫 화면에서 실제 확인할 수 있는 세 가지 조건과 기초 위험 신호만 판정한다. */
export function homeCandidateFacts(stock: HomeStock, now = new Date(), t: Translate = ko) {
    const income = finite(stock.net_income) && stock.net_income !== 0 ? stock.net_income : null;
    const eps = finite(stock.eps) ? stock.eps : null;
    const bps = finite(stock.bps) ? stock.bps : null;
    const profitable = income !== null ? income > 0 : eps !== null ? eps > 0 : null;
    const conflicts = income !== null && eps !== null && (income > 0) !== (eps > 0);
    const conditions = [
        { id: "per10", label: t("candidate.per10"), formula: "0 < PER ≤ 10", met: finite(stock.per) && stock.per > 0 ? stock.per <= 10 : null },
        { id: "low_pbr", label: t("candidate.low_pbr"), formula: "0 < PBR < 0.5", met: finite(stock.pbr) && stock.pbr > 0 ? stock.pbr < .5 : null },
        { id: "ncav", label: "NCAV", formula: t("candidate.ncavFormula"), met: finite(stock.ncav_ratio) ? stock.ncav_ratio >= 1 : null },
    ];
    const caution: string[] = [];
    const unknown: string[] = [];
    if (profitable === false) caution.push(t("candidate.loss"));
    if (finite(stock.ncav_ratio) && stock.ncav_ratio < 0) caution.push(t("candidate.negativeNcav"));
    if (bps !== null && bps <= 0) caution.push(t("candidate.negativeBps"));
    if (conflicts) caution.push(t("candidate.signConflict"));
    if (profitable === null) unknown.push(t("candidate.noProfit"));
    if (bps === null) unknown.push(t("candidate.noBps"));
    if (!finite(stock.per) || stock.per <= 0 || !finite(stock.pbr) || stock.pbr <= 0) unknown.push(t("candidate.partialMultiples"));
    const freshness = financialFreshness(scanFinancialPeriods(stock), now);
    if (freshness.status === "stale") caution.push(freshness.label);
    if (freshness.status === "unknown") unknown.push(freshness.label);
    const date = /^\d{8}$/.test(stock.scan_date) ? `${stock.scan_date.slice(0, 4)}-${stock.scan_date.slice(4, 6)}-${stock.scan_date.slice(6, 8)}` : "";
    const today = new Date(now.getTime() + 9 * 3600000).toISOString().slice(0, 10);
    const age = (Date.parse(today) - Date.parse(date)) / 86400000;
    if (!date || !Number.isFinite(age) || age < 0) unknown.push(t("candidate.noDate"));
    else if (age > 3) caution.push(t("candidate.stalePrice"));
    const status = caution.length ? "caution" : unknown.length ? "unknown" : "checked";
    // EPS/BPS로 같은 기준의 ROE를 계산할 수 없는 경우 값을 만들어내지 않는다.
    const roe = eps !== null && bps !== null && bps > 0 && !conflicts ? eps / bps * 100 : null;
    return { conditions, matched: conditions.filter(condition => condition.met === true).length, profitable, roe, status, issues: [...caution, ...unknown], freshness };
}

/** 현재 표시 후보 중 기본 점검 통과·가격 조건 1개 이상 충족 → 충족 수 → 시총 순. 임의 점수나 수익 예측은 사용하지 않는다. */
export function pickHomeCandidate(stocks: HomeStock[], now = new Date()) {
    return stocks.filter(stock => isValuationEligible(stock) && homeCandidateFacts(stock, now).status === "checked" && homeCandidateFacts(stock, now).profitable === true && homeCandidateFacts(stock, now).matched > 0)
        .sort((a, b) => homeCandidateFacts(b, now).matched - homeCandidateFacts(a, now).matched || b.market_cap - a.market_cap || a.ticker.localeCompare(b.ticker))[0] ?? null;
}

import { applyFilters, DEFAULT_SORT, sortList, withUsEngNames } from "@/app/(screener)/screener/filters";
import { createTranslator } from "next-intl";
import { MAILING_PICKS_PER_MARKET, SKILLS, activeBuild, buildCode, buildConditions, buildFilters, buildName, buildTreeView, funnelSteps, scoreByBuild, spentPoints, type AppliedLevels, type Build } from "@/app/(screener)/screener/build";
import { buildWords, type BuildTranslate } from "@/app/(screener)/screener/buildWords";
import { createBackendHeaders } from "@/lib/server/proxyIdentity";
import { krStockDisplayName } from "@/lib/utils/krStockNames";
import en from "../../messages/en.json" with { type: "json" };
import ja from "../../messages/ja.json" with { type: "json" };
import nasdaq from "../../public/data/usStockSymbols/nasdaq_full_tickers.json" with { type: "json" };
import nyse from "../../public/data/usStockSymbols/nyse_full_tickers.json" with { type: "json" };
import amex from "../../public/data/usStockSymbols/amex_full_tickers.json" with { type: "json" };

type Market = "KR" | "US";
type ScanRow = Parameters<typeof applyFilters>[0][number];

export async function loadMailingScan(country: Market, userId: string): Promise<ScanRow[]> {
    const base = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");
    if (!base) throw new Error("Mailing scan source is not configured");

    const secret = process.env.INTERNAL_JWT_SECRET;
    const headers = secret ? await createBackendHeaders(new Headers(), { id: userId }, secret, true, true) : undefined;
    const query = new URLSearchParams({ date: "latest", strategy: "all", limit: "2500", sort: "ncav_ratio", order: "desc", country });
    const response = await fetch(`${base}/scan/daily?${query}`, {
        headers, cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error("Preview source unavailable");
    const result = await response.json();
    if (!Array.isArray(result?.data)) throw new Error("Unexpected preview data");
    return country === "US" ? withUsEngNames(result.data, ticker => usMaster().get(ticker)?.name) : result.data;
}

type UsMasterStock = { name: string; koreanName?: string };
let master: Map<string, UsMasterStock> | undefined;
const usMaster = () => master ??= new Map([...nasdaq, ...nyse, ...amex].map(stock => [stock.symbol.trim().toUpperCase(), stock as UsMasterStock]));

/** 증권사 마스터 영문명은 'LEXINFINTECH HOLDINGS LTD EACH ADS REP 2 ORD SHS CLASS A' 처럼 증권 설명이 붙어 있다.
 *  메일 제목줄에 맞게 증권 설명과 법인 꼬리(INC·LTD 등)를 뗀다. */
export function shortUsName(name: string) {
    let short = name.trim().replace(/\s+(EACH\b|SPONSORED\b|SPON\b|AMERICAN DEPOS|ADS\b|ADR\b|ORD(INARY)?\s+SH|COMMON\s+STOCK|CLASS\s+[A-Z]\b|CL\s+[A-Z]\b|SHS\b|UNITS?\b|WTS?\b|WARRANTS?\b).*$/i, "");
    for (let pass = 0; pass < 2; pass++) short = short.replace(/[\s,]+(INC|CORP|CORPORATION|CO|LTD|LIMITED|PLC|LLC|L\.?P|N\.?V|S\.?A|AG|SE)\.?$/i, "");
    return short.trim() || name.trim();
}

/** 스캔 자료의 날짜(YYYYMMDD). 행마다 scan_date 가 있고, 가장 늦은 날짜가 이 자료의 기준일이다. */
export function latestScanDate(rows: ScanRow[]) {
    return rows.reduce<string | null>((latest, row) => {
        const date = String(row.scan_date ?? "").replaceAll("-", "");
        return /^\d{8}$/.test(date) && (!latest || date > latest) ? date : latest;
    }, null);
}

export function filterMailingScan(rows: ScanRow[], country: Market, build: Build) {
    return applyFilters(rows, {
        country, strategies: new Set(), q: "", markets: new Set(), sectors: new Set(),
        minTrAmt: 0,
        ...buildFilters(build, country),
    });
}

export { MAILING_PICKS_PER_MARKET };

/** 회원이 메일을 받는 언어. 한국어는 build.ts 의 문구를 그대로 쓴다. */
export type MailingLocale = "ko" | "en" | "ja";
export const isMailingLocale = (value: unknown): value is MailingLocale => value === "ko" || value === "en" || value === "ja";
const translations = { en, ja };

/** 종목 이름. 국내는 영문·일문 이름표를 찾는다. 미국 스캔 이름은 티커뿐이라 증권사 마스터에서
 *  한국어 메일은 한글명, 영어·일본어 메일은 다듬은 영문명을 쓰고, 마스터에 없으면 티커로 둔다. */
function stockName(row: ScanRow, country: Market, locale: MailingLocale) {
    const ticker = String(row.ticker);
    const name = String(row.name || ticker);
    if (country === "KR") return locale === "ko" ? name : krStockDisplayName(ticker, name, locale);
    const stock = usMaster().get(ticker.trim().toUpperCase());
    if (locale === "ko") return stock?.koreanName || (name !== ticker ? name : stock ? shortUsName(stock.name) : ticker);
    return stock ? shortUsName(stock.name) : /[가-힣]/.test(name) ? ticker : name;
}

/** 빌드를 통과한 종목 수와, 빌드 점수 순서(줄 세울 스킬이 없으면 스크리너 기본 정렬)로 고른 상위 몇 개.
 *  메일이 빌드를 다시 그릴 수 있게 빌드 이름·조건·줄인 트리·단계별 종목 수도 함께 준다. 문구는 locale 언어로 적는다.
 *  applied 는 메일 화면에서 낮추거나 꺼 둔 스킬의 적용 레벨이다. 종목·조건·이름은 그 레벨로 고르고, 트리·포인트·링크는 찍은 빌드 그대로 둔다. */
export function mailingPicks(rows: ScanRow[], country: Market, build: Build, locale: MailingLocale = "ko", applied: AppliedLevels = {}) {
    const active = activeBuild(build, applied);
    const t = locale === "ko" ? null
        : createTranslator({ locale, messages: translations[locale], namespace: "investmentBuild" }) as unknown as BuildTranslate;
    const words = t && buildWords(t, country);
    const passed = sortList(filterMailingScan(rows, country, active), DEFAULT_SORT, "desc");
    const scored = (words ? scoreByBuild(passed, active, words.reasons) : scoreByBuild(passed, active))
        ?? passed.map(row => ({ row, score: null, reasons: [] }));
    const trees = buildTreeView(build);
    return {
        count: passed.length,
        stocks: scored.slice(0, MAILING_PICKS_PER_MARKET).map(({ row, score, reasons }) =>
            ({ ticker: String(row.ticker), name: stockName(row, country, locale), score, reasons })),
        screener: `/screener?b=${buildCode(country, build)}`,
        name: words ? words.buildName(active) : buildName(active, country),
        points: spentPoints(build),
        conditions: words
            ? SKILLS.filter(skill => active[skill.id] > 0).map(skill => words.levelLabel(skill, active[skill.id] - 1))
            : buildConditions(active, country),
        trees: words ? trees.map(tree => ({ ...tree, ...words.tree(tree.id),
            tiers: tree.tiers.map(tier => tier.map(node => ({ ...node, icon: words.icon(node.id) }))) })) : trees,
        funnel: funnelSteps(build).map(step => ({
            label: !t || !words ? step.label : step.tree ? `+ ${words.tree(step.tree).label}` : t("funnelAll"),
            count: filterMailingScan(rows, country, activeBuild(step.build, applied)).length,
        })),
    };
}

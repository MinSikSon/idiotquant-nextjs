"use client";

import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Lock, Plus, X } from "lucide-react";
import styles from "./research-preview.module.css";
import { StockLogo } from "@/components/stockLogo";
import analyzeStyles from "@/app/(analyze)/analyze/analyze.module.css";
import screenerStyles from "@/app/(screener)/screener/screener.module.css";
import { PageSearch } from "@/components/page-search";
import { PAGE_ACTION_CLS, PAGE_PRIMARY_ACTION_CLS, PAGE_WIDTH, PageHeader } from "@/components/pageHeader";
import { useStockSearchModal } from "@/components/stock-search-provider";
import { useStrategyText } from "@/i18n/strategy-labels";
import { PREVIEW_RESULT_LIMIT, PREVIEW_STRATEGIES, parsePreviewStock } from "@/lib/researchPreview";
import { loadStaticStockData, type StaticStockData } from "@/lib/utils/stockSearchData";
import { CONTROL_INPUT_CLS } from "@/lib/ui-controls";

type BasicStock = { ticker: string; name: string; country: "KR" | "US" };
type Result = { ticker: string; name: string; price?: number; per?: number; pbr?: number; country: "KR" | "US" };

function resolveStock(input: string, data: StaticStockData | null): BasicStock {
    const parsed = parsePreviewStock(input);
    const ticker = parsed?.ticker ?? input.trim().toUpperCase();
    const kr = data?.krStocks.find(stock => stock.symbol === ticker || stock.koreanName === input || stock.name === input);
    if (parsed?.market === "KR" || (!parsed && (kr || /^\d{6}$/.test(ticker)))) return { ticker: kr?.symbol ?? ticker, name: kr?.koreanName ?? kr?.name ?? input, country: "KR" };
    const us = data?.usStocks.find(stock => stock.symbol === ticker || stock.name.toUpperCase() === ticker);
    return { ticker: us?.symbol ?? ticker, name: us?.name ?? input, country: "US" };
}

function PreviewResults({ mode, request, stocks, discoveryCountry, strategyLabel, detailAction }: {
    mode: "analyze" | "screener" | "compare";
    request?: string;
    stocks?: BasicStock[];
    discoveryCountry?: "KR" | "US";
    strategyLabel?: string;
    detailAction?: ReactNode;
}) {
    const t = useTranslations("researchPreview");
    const locale = useLocale();
    const [results, setResults] = useState<Result[] | null>(null);
    const [failed, setFailed] = useState(false);
    useEffect(() => {
        const controller = new AbortController();
        const read = async (url: string) => {
            const response = await fetch(url, { signal: controller.signal });
            if (!response.ok) throw new Error("preview");
            return response.json();
        };
        const selection = stocks ?? [];
        const load = request && discoveryCountry
            ? read(request).then(result => (result.data as Result[]).map(row => ({ ...row, country: discoveryCountry })))
            : Promise.allSettled(selection.map(stock => read("/api/public/home-quote?" + new URLSearchParams({
                ticker: stock.ticker, country: stock.country,
            })).then(quote => ({ ...stock, price: quote.price, per: quote.per, pbr: quote.pbr })))).then(entries => {
                if (!entries.some(entry => entry.status === "fulfilled")) throw new Error("quote");
                return entries.map((entry, index) => entry.status === "fulfilled" ? entry.value : selection[index]);
            });
        load.then(rows => { if (!controller.signal.aborted) setResults(rows); })
            .catch(() => { if (!controller.signal.aborted) setFailed(true); });
        return () => controller.abort();
    }, [request, stocks, discoveryCountry]);

    const priceLabel = ({ price, country }: Result) => price == null ? "—" : new Intl.NumberFormat(locale, {
        style: "currency", currency: country === "KR" ? "KRW" : "USD",
    }).format(price);
    const number = (value?: number) => typeof value === "number" && Number.isFinite(value) ? value.toLocaleString(locale, { maximumFractionDigits: 2 }) : "—";
    const stock = results?.[0];
    if (mode === "analyze") return <>
        <PageHeader className={analyzeStyles.header} containerClassName={`${PAGE_WIDTH.data} ${analyzeStyles.container}`}
            title={stock?.name ?? stocks?.[0]?.name ?? t("analyze")}
            icon={stock && <StockLogo ticker={stock.ticker} name={stock.name} isUs={stock.country === "US"} />}
            meta={stock && <div className="flex flex-wrap items-baseline gap-2">
                <span className={analyzeStyles.quoteTicker}>{stock.ticker}</span>
                <span className={analyzeStyles.quoteAux}>{t(stock.country === "US" ? "us" : "kr")}</span>
                <span className={analyzeStyles.quotePrice}>{priceLabel(stock)}</span>
            </div>}
            compactMeta={stock && <><span>{stock.ticker}</span><span className="font-semibold tabular-nums">{priceLabel(stock)}</span></>}
            primaryAction={stock && detailAction} />
        <main className={`${PAGE_WIDTH.data} ${analyzeStyles.container} ${analyzeStyles.content} ${styles.content} space-y-4 pb-8`}>
            {stock ? <section aria-label={t("results")} className={styles.sheet}>
                <div className={styles.feature}>
                    <div>
                        <h2>{stock.name}</h2>
                        <p>{stock.ticker} · {t(stock.country === "US" ? "us" : "kr")}</p>
                    </div>
                    <Image src="/images/onboarding/search-company.webp" alt="" width={160} height={160} />
                </div>
                <dl className={styles.ratios}>
                    <div><dt>{t("price")}</dt><dd>{priceLabel(stock)}</dd></div>
                    {([["PER", stock.per], ["PBR", stock.pbr]] as const).map(([label, value]) => <div key={label}>
                        <dt>{label}</dt>
                        <dd>{number(value)}</dd>
                    </div>)}
                </dl>
            </section> : <p role="status" className="py-3 text-sm">{t(failed ? "failed" : "loading")}</p>}
        </main>
    </>;

    if (failed || !results || !results.length) return <p role="status" className="py-3 text-sm">{t(failed ? "failed" : !results ? "loading" : "empty")}</p>;
    const company = ({ ticker, country, name }: Result) => <div className={styles.company}>
        <StockLogo ticker={ticker} name={name} isUs={country === "US"} decorative />
        <div>{name}<span>{ticker} · {country}</span></div>
    </div>;
    if (mode === "compare") return <section aria-label={t("results")} className={styles.sheet}>
        <div className={styles.sheetHeading}>
            <div>
                <h2>{t("compare")}</h2>
                <p>{t("compareScope")}</p>
            </div>
            <div className={styles.compareTools}>
                <Image src="/images/onboarding/newsletter-history-coyote.webp" alt="" width={112} height={112} />
                {detailAction}
            </div>
        </div>
        <table aria-label={t("results")} className={`${styles.table} ${styles.matrix}`}>
            <thead><tr>
                <td />
                {results.map(row => <th key={row.country + row.ticker} scope="col">{company(row)}</th>)}
            </tr></thead>
            <tbody>
                {([
                    [t("price"), priceLabel],
                    ["PER", (row: Result) => number(row.per)],
                    ["PBR", (row: Result) => number(row.pbr)],
                ] as const).map(([label, value]) => <tr key={label}>
                    <th scope="row">{label}</th>
                    {results.map(row => <td key={row.country + row.ticker}>{value(row)}</td>)}
                </tr>)}
            </tbody>
        </table>
    </section>;
    return <section aria-label={t("results")} className={styles.sheet}>
        <div className={`${styles.feature} ${styles.discovery}`}>
            <div>
                <h2>{strategyLabel}</h2>
                <p>{t("screenerScope", { count: PREVIEW_RESULT_LIMIT })}</p>
                {detailAction}
            </div>
            <Image src="/images/onboarding/newsletter-coyote.webp" alt="" width={140} height={152} />
        </div>
        <div className="overflow-x-auto">
            <table aria-label={t("results")} className={styles.table}>
                <thead><tr>
                    {[t("stock"), t("price"), "PER", "PBR"].map(label => <th key={label} scope="col">{label}</th>)}
                </tr></thead>
                <tbody>{results.map(row => <tr key={row.country + row.ticker}>
                    <th scope="row">{company(row)}</th>
                    <td>{priceLabel(row)}</td>
                    <td>{number(row.per)}</td>
                    <td>{number(row.pbr)}</td>
                </tr>)}</tbody>
            </table>
        </div>
    </section>;
}

export function ResearchPreview({ mode }: { mode: "analyze" | "screener" | "compare" }) {
    const t = useTranslations("researchPreview");
    const params = useSearchParams();
    const router = useRouter();
    const pathname = usePathname();
    const strategyText = useStrategyText();
    const { openSearch } = useStockSearchModal();
    const [directory, setDirectory] = useState<StaticStockData | null>(null);
    useEffect(() => {
        if (mode !== "screener") void loadStaticStockData().then(setDirectory).catch(() => {});
    }, [mode]);
    const country = params.get("country") === "US" ? "US" : "KR";
    const strategy = PREVIEW_STRATEGIES.find(id => id === params.get("strategies")) ?? PREVIEW_STRATEGIES[0];
    const ticker = params.get("ticker");
    const entries = useMemo(() => mode === "compare" ? [...new Set(params.getAll("stock").filter(Boolean))].slice(0, 2) : ticker ? [ticker] : [], [mode, params, ticker]);
    const stocks = useMemo(() => entries.map(value => resolveStock(value, directory)), [entries, directory]);
    const stockNames = useMemo(() => directory ? [...directory.krStocks, ...directory.usStocks] : undefined, [directory]);
    const update = (change: (query: URLSearchParams) => void) => {
        const query = new URLSearchParams(params.toString());
        change(query);
        router.replace(pathname + (query.size ? "?" + query : ""), { scroll: false });
    };
    const select = (value: string) => update(query => {
        if (mode === "analyze") query.set("ticker", value);
        else if (entries.length < 2 && !stocks.some(stock => stock.ticker === resolveStock(value, directory).ticker)) {
            query.append("stock", value);
        }
    });
    const detail = new URLSearchParams(params.toString());
    detail.set("detail", "1");
    if (mode === "screener") {
        detail.set("country", country);
        detail.set("strategies", strategy);
    }
    if (mode === "compare") {
        detail.delete("stock");
        for (const stock of stocks) detail.append("stock", `${stock.country}:${stock.ticker}`);
    }
    const detailAction = (mode !== "compare" || entries.length === 2) && <a className={PAGE_ACTION_CLS} href={pathname + "?" + detail}>
        <Lock size={15} aria-hidden="true" />{t(`${mode}Detail`)}
    </a>;
    const search = mode !== "screener" && <PageSearch purpose={mode === "compare" ? "compare" : "analyze"} onSelect={select}
        stockNames={stockNames} options={directory?.allTickers} />;
    if (mode === "analyze" && stocks.length) return <div className={`${analyzeStyles.page} min-h-screen ${styles.page}`}>
        {search}
        <PreviewResults key={JSON.stringify(stocks)} mode={mode} stocks={stocks} detailAction={detailAction} />
    </div>;

    return <div className={`min-h-screen ${styles.page} ${mode === "screener" ? screenerStyles.page : ""}`}>
        {search}
        <PageHeader title={t(mode)} mobileTitleInNavigation mobileCompact
            primaryAction={mode !== "screener" && entries.length < 2 ? <button type="button" className={PAGE_PRIMARY_ACTION_CLS} onClick={openSearch}>
                <Plus size={16} aria-hidden="true" />{t(mode === "compare" ? "addStock" : "findStock")}
            </button> : undefined} />
        <main className={`${PAGE_WIDTH.data} service-content space-y-4 pb-10`}>
            {mode === "screener" && <div className={`flex flex-wrap items-center gap-3 ${screenerStyles.filterSection}`}>
                <label className="flex items-center gap-2">{t("market")}
                <select aria-label={t("market")} className={CONTROL_INPUT_CLS} value={country} onChange={event => update(query => query.set("country", event.target.value))}>
                    <option value="KR">{t("kr")}</option><option value="US">{t("us")}</option>
                </select>
            </label>
                <label className="flex items-center gap-2">{t("strategy")}
                    <select aria-label={t("strategy")} className={`${CONTROL_INPUT_CLS} ${screenerStyles.strategyControl}`} value={strategy} onChange={event => update(query => query.set("strategies", event.target.value))}>
                        {PREVIEW_STRATEGIES.map(id => <option key={id} value={id}>{strategyText(id)}</option>)}
                    </select>
                </label>
            </div>}
            {mode !== "screener" && !stocks.length && <p className="text-sm">{t(`${mode}Scope`, { count: PREVIEW_RESULT_LIMIT })}</p>}
            {mode === "compare" && entries.length > 0 && <div className="flex flex-wrap gap-2">
                {entries.map((entry, index) => <button type="button" key={entry} className={PAGE_ACTION_CLS}
                    aria-label={t("remove", { stock: stocks[index].name })}
                    onClick={() => update(query => { query.delete("stock"); for (const remaining of entries.filter(value => value !== entry)) query.append("stock", remaining); })}>
                    {stocks[index].name} <X size={15} aria-hidden="true" /></button>)}
            </div>}
            {mode === "screener"
                ? <PreviewResults key={country + strategy} mode={mode} discoveryCountry={country} strategyLabel={strategyText(strategy)} detailAction={detailAction}
                    request={`/api/proxy/scan/preview?country=${country}&strategy=${strategy}`} />
                : stocks.length > 0 && <PreviewResults key={JSON.stringify(stocks)} mode={mode} stocks={stocks} detailAction={detailAction} />}
        </main>
    </div>;
}

"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { LiquidityBadge, w52Position } from "@/app/(screener)/screener/components/LiquidityBadge";
import { SheetHead } from "@/app/(screener)/screener/components/SheetHead";
import { StockLogo } from "@/components/stockLogo";
import { PAGE_ACTION_CLS, PAGE_PRIMARY_ACTION_CLS } from "@/components/pageHeader";
import { scanDateLabel } from "@/lib/features/stockLikes/changes";
import { watchlistExchange } from "@/lib/features/stockLikes/markets";
import { isValued, signedPercent, type MappedStock } from "@/lib/features/stockLikes/priceMap";
import { valuationComparisonAxis } from "@/lib/utils/valuationSummary";
import { formatStockPrice } from "./format";
import styles from "./watchlist.module.css";

export const WIDE_VIEWPORT_QUERY = "(min-width: 1024px)";

type StockDetailProps = {
    stock: MappedStock;
    name: string;
    action: { label: string; onClick: () => void };
    analysis: { href: string; onClick?: () => void };
};

export function StockDetailSheet({ onClose, ...detail }: StockDetailProps & { onClose: () => void }) {
    const t = useTranslations("watchlist");
    const dialog = useRef<HTMLDialogElement>(null);

    useEffect(() => {
        const element = dialog.current!;
        if (!element.open) element.showModal();
        const wide = window.matchMedia(WIDE_VIEWPORT_QUERY);
        const closeWhenWide = () => { if (wide.matches) element.close(); };
        wide.addEventListener("change", closeWhenWide);
        return () => wide.removeEventListener("change", closeWhenWide);
    }, []);

    return <dialog ref={dialog} aria-label={t("detailAria", { name: detail.name })} className={styles.sheet} onClose={onClose}
        onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
        <SheetHead className={styles.sheetHead} closeLabel={t("closeDetail")} onClose={() => dialog.current?.close()}>
            <StockIdentity {...detail} />
        </SheetHead>
        <StockFigures {...detail} />
    </dialog>;
}

export function StockDetailPanel(detail: StockDetailProps) {
    const t = useTranslations("watchlist");
    return <aside aria-label={t("detailAria", { name: detail.name })} className={styles.side}>
        <StockIdentity {...detail} />
        <StockFigures {...detail} />
    </aside>;
}

function StockIdentity({ stock: { item }, name }: StockDetailProps) {
    const t = useTranslations("watchlist");
    const exchange = watchlistExchange(item);
    const meta = [
        item.ticker !== name && item.ticker,
        exchange !== "unknown" && t(`markets.${exchange as "KOSPI"}`),
        item.scan_date && t("scanDate", { date: scanDateLabel(item.scan_date) }),
    ].filter(Boolean).join(" · ");
    return <div className={styles.identity}>
        <StockLogo ticker={item.ticker} name={name} isUs={!!item.is_us} decorative />
        <div>
            <p className={styles.name}>{name}</p>
            <p className={styles.meta}>{meta}</p>
        </div>
    </div>;
}

function StockFigures({ stock, action, analysis }: StockDetailProps) {
    const t = useTranslations("watchlist");
    const home = useTranslations("home");
    const locale = useLocale();
    const { item, models } = stock;
    const price = (value: number) => formatStockPrice(value, !!item.is_us, locale);
    const position = w52Position(item);
    const facts = [
        { label: "PER", value: item.per !== null && item.per > 0 && item.per.toFixed(1) },
        { label: "PBR", value: item.pbr !== null && item.pbr > 0 && item.pbr.toFixed(2) },
        { label: "ROE", value: item.roe !== null && `${item.roe.toFixed(1).replace("-", "−")}%` },
        { label: t("week52"), value: position !== null && `${position.toFixed(0)}%` },
        { label: t("sector"), value: item.sector },
    ].filter(fact => fact.value);

    return <>
        {isValued(stock) ? <p className={styles.headline}>
            <strong data-cheap={stock.valuation.gap > 0 || undefined}>{signedPercent(stock.valuation.gap)}</strong>
            <span>{price(stock.valuation.price)} → {price(stock.valuation.target)}</span>
        </p> : <p className={`${styles.meta} mt-2`}>{home(item.scan_date ? "valuationMissing" : "scanMissing")}</p>}
        {item.last_price !== null && item.last_price > 0 && models.some(model => model.targetPrice !== null)
            && <ModelComparison models={models} current={item.last_price} price={price} />}
        <dl className={styles.facts}>
            {facts.map(({ label, value }) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
        {item.scan_date && <div className="mt-1"><LiquidityBadge item={item} /></div>}
        <div className={styles.actions}>
            <button type="button" className={PAGE_ACTION_CLS} onClick={action.onClick}>{action.label}</button>
            <Link href={analysis.href} onClick={analysis.onClick} className={PAGE_PRIMARY_ACTION_CLS}>{t("openAnalysis")}</Link>
        </div>
    </>;
}

function ModelComparison({ models, current, price }: { models: MappedStock["models"]; current: number; price: (value: number) => string }) {
    const t = useTranslations("watchlist");
    const locale = useLocale();
    const axis = valuationComparisonAxis(current, models.map(model => model.targetPrice));
    const times = { ko: "배", en: "×", ja: "倍" }[locale] ?? "×";
    return <dl className={styles.models}>
        {models.map(({ label, basis, targetPrice, gapPercent }) => <div key={label}>
            <dt>{t(`models.${label as "NCAV"}`)} <small>{label} {basis.replace(/배$/, times)}</small></dt>
            <dd aria-hidden="true" className={styles.modelTrack}>
                <span className={styles.modelPrice} style={{ left: `${axis.position(current)}%` }} />
                {targetPrice !== null && <span className={styles.modelTarget} style={{ left: `${axis.position(targetPrice)}%` }} />}
            </dd>
            <dd>{targetPrice === null ? t("cannotCalculate") : price(targetPrice)}</dd>
            <dd data-cheap={(gapPercent !== null && gapPercent > 0) || undefined}>{gapPercent !== null && signedPercent(gapPercent)}</dd>
        </div>)}
    </dl>;
}

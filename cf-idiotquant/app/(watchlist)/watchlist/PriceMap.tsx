"use client";

import { useLocale, useTranslations } from "next-intl";
import { LiquidityBadge } from "@/app/(screener)/screener/components/LiquidityBadge";
import { PRICE_BASES, axisPosition, exceedsAxis, isValued, signedPercent, type MappedStock, type PriceBasis, type watchPriceMap } from "@/lib/features/stockLikes/priceMap";
import { isCautionAdvised, isDelisting, isHalted, isManaged, isOverheated, marketWarn } from "@/lib/utils/stockRisk";
import { formatStockPrice } from "./format";
import styles from "./watchlist.module.css";

const TRADING_ALERTS = [isDelisting, isHalted, isManaged, isCautionAdvised, isOverheated, marketWarn];

type PriceMapProps = {
    map: ReturnType<typeof watchPriceMap>;
    basis: PriceBasis;
    asOf: string | null;
    onBasisChange: (basis: PriceBasis) => void;
    selected: string | undefined;
    nameOf: (stock: MappedStock) => string;
    onSelect: (ticker: string) => void;
};

export function PriceMap({ map, basis, asOf, onBasisChange, selected, nameOf, onSelect }: PriceMapProps) {
    const t = useTranslations("watchlist");
    const groups = [
        { key: "cheap", stocks: map.cheap },
        { key: "expensive", stocks: map.expensive },
        { key: "unvalued", stocks: map.unvalued },
    ] as const;
    const hasAxis = map.cheap.length + map.expensive.length > 0;

    return <div>
        <div role="region" aria-label={t("mapAria")} className={styles.map}>
            <div role="group" aria-label={t("basisAria")} className={styles.bases}>
                {PRICE_BASES.map(value => <button key={value} type="button" aria-pressed={basis === value} onClick={() => onBasisChange(value)} className="service-button-quiet">
                    {value === "median" ? t("medianBasis") : <>{t(`models.${value}`)} <small>{value}</small></>}
                </button>)}
            </div>
            {hasAxis && <div aria-hidden="true" className={styles.axis}>
                <div className={styles.ticks}>
                    <span style={{ left: `${axisPosition(-100)}%` }}>−100%</span>
                    <span className={styles.tickPrice} style={{ left: `${axisPosition(0)}%` }}>{t("priceLine")}</span>
                    <span style={{ left: `${axisPosition(100)}%` }}>+100%</span>
                </div>
            </div>}
            {groups.map(({ key, stocks }) => stocks.length > 0 && <section key={key}>
                <h2 className={styles.groupTitle}><span>{t(key)}</span><span>{stocks.length}</span></h2>
                <ul>
                    {stocks.map(stock => <li key={stock.item.ticker}>
                        <PriceMapRow stock={stock} name={nameOf(stock)} current={stock.item.ticker === selected} onSelect={onSelect} />
                    </li>)}
                </ul>
            </section>)}
        </div>
        <p className={styles.legend}>
            {hasAxis && <>
                <span aria-hidden="true"><i className={styles.legendLine} />{t("priceLine")}</span>
                <span aria-hidden="true"><i className={styles.legendMedian} />{basis === "median" ? t("median") : t("modelTarget", { model: `${t(`models.${basis}`)} ${basis}` })}</span>
                <span aria-hidden="true"><i className={styles.legendRange} />{t("range")}</span>
            </>}
            {asOf && <span>{asOf}</span>}
        </p>
    </div>;
}

function PriceMapRow({ stock, name, current, onSelect }: { stock: MappedStock; name: string; current: boolean; onSelect: (ticker: string) => void }) {
    const t = useTranslations("watchlist");
    const home = useTranslations("home");
    const locale = useLocale();
    const { item } = stock;
    const price = item.last_price;

    return <button type="button" aria-current={current || undefined} onClick={() => onSelect(item.ticker)} className={`service-button-quiet ${styles.row}`}
        aria-label={isValued(stock) ? t("rowAria", { name, gap: signedPercent(stock.valuation.gap) }) : undefined}>
        <span>
            <span className={styles.name}>{name}</span>
            {price !== null && price > 0 && <span className={styles.rowPrice}>{formatStockPrice(price, !!item.is_us, locale)}</span>}
            {TRADING_ALERTS.some(alert => alert(item)) && <LiquidityBadge item={item} />}
        </span>
        {isValued(stock) ? <PriceTrack valuation={stock.valuation} /> : <span className={styles.reason}>{home(item.scan_date ? "valuationMissing" : "scanMissing")}</span>}
    </button>;
}

function PriceTrack({ valuation: { gap, low, high } }: { valuation: NonNullable<MappedStock["valuation"]> }) {
    const cheap = gap > 0 || undefined;
    return <>
        <span aria-hidden="true" className={styles.track}>
            <span className={styles.priceLine} style={{ left: `${axisPosition(0)}%` }} />
            <span className={styles.range} style={{ left: `${axisPosition(low)}%`, width: `${axisPosition(high) - axisPosition(low)}%` }} />
            {exceedsAxis(high) && <span className={styles.overflow} />}
            <span data-cheap={cheap} className={styles.median} style={{ left: `${axisPosition(gap)}%` }} />
        </span>
        <span data-cheap={cheap} className={styles.gap}>{signedPercent(gap)}</span>
    </>;
}

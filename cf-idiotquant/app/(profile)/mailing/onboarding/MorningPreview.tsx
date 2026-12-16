"use client";

import { useState } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { sampleSnapshots, sampleStocks } from "./historySample";
import styles from "./MorningPreview.module.css";

const exampleEdition = new Date("2026-01-02T00:00:00Z");
const quartersShown = 12;
const lastQuarter = quartersShown - 1;
const stocks = [
    { name: "samsung", stock: sampleStocks[0] },
    { name: "hyundai", stock: sampleStocks[2] },
    { name: "nvidia", stock: sampleStocks[3] },
] as const;

const stockPreviews = stocks.map(({ name, stock }) => ({
    name,
    ticker: stock.ticker,
    currency: stock.market === "US" ? "USD" : "KRW",
    quarters: sampleSnapshots(stock, "2025-12-31").slice(-quartersShown).map(({ date, price, models }) => ({
        date,
        price,
        fair: models.find(model => model.label === "PER")?.targetPrice ?? null,
    })),
}));

export default function MorningPreview() {
    const t = useTranslations("mailingOnboarding.morning");
    const format = useFormatter();
    const locale = useLocale();
    const [selection, setSelection] = useState({ stock: 0, quarter: lastQuarter });
    const { quarters, currency } = stockPreviews[selection.stock];
    const point = quarters[selection.quarter];
    const quarter = t("quarter", {
        year: point.date.slice(0, 4),
        quarter: Math.ceil(Number(point.date.slice(5, 7)) / 3),
    });
    const money = (value: number) => locale === "ko" && currency === "KRW"
        ? `${format.number(value)}원`
        : format.number(value, { style: "currency", currency });
    const difference = point.fair === null ? null : point.price - point.fair;

    const plotValues = quarters.flatMap(({ price, fair }) => fair === null ? [price] : [price, fair]);
    const low = Math.min(...plotValues);
    const span = Math.max(...plotValues) - low || 1;
    const x = (index: number) => 10 + index * 380 / lastQuarter;
    const y = (value: number) => 106 - (value - low) * 90 / span;

    return (
        <article className={styles.paper} aria-label={t("paperTitle")}>
            <div className={styles.heading}>
                <h2>{t("paperTitle")}</h2>
                <p>
                    <time dateTime="2026-01-02">{format.dateTime(exampleEdition, { dateStyle: "medium", timeZone: "UTC" })}</time>
                    <span>{t("exampleLabel")}</span>
                </p>
            </div>
            <div className={styles.tabs} role="group" aria-label={t("stockPicker")}>
                {stockPreviews.map(({ name, ticker }, index) => (
                    <button key={ticker} type="button" aria-pressed={selection.stock === index}
                        onClick={() => setSelection({ stock: index, quarter: lastQuarter })}>
                        {t(name)}
                    </button>
                ))}
            </div>
            <div className={styles.period}>
                <strong>{quarter}</strong>
                <span>{t("chooseQuarter")}</span>
            </div>
            <dl className={styles.prices}>
                <div>
                    <dt>{t("price")}</dt>
                    <dd>{money(point.price)}</dd>
                </div>
                <div className={styles.fair}>
                    <dt>{t("fairValue")}</dt>
                    <dd>{point.fair === null ? "—" : money(point.fair)}</dd>
                </div>
            </dl>
            <div className={styles.plot}>
                <svg viewBox="0 0 400 132" aria-hidden="true">
                    {[16, 46, 76, 106].map(row =>
                        <path key={row} className={styles.grid} d={`M10 ${row}H390`} />
                    )}
                    <path className={styles.cursor} d={`M${x(selection.quarter)} 7V114`} />
                    {(["price", "fair"] as const).map(series => {
                        const value = point[series];
                        const path = quarters.map((sample, index) => sample[series] === null ? "" :
                            `${index === 0 || quarters[index - 1][series] === null ? "M" : "L"}${x(index)} ${y(sample[series])}`
                        ).join(" ");
                        return (
                            <g key={series} className={series === "fair" ? styles.fairLine : styles.priceLine}>
                                <path d={path} />
                                {value !== null && <circle cx={x(selection.quarter)} cy={y(value)} r={4.5} />}
                            </g>
                        );
                    })}
                    {[0, 4, 8].map(index =>
                        <text className={styles.year} key={index} x={x(index)} y="130">
                            {quarters[index].date.slice(0, 4)}
                        </text>
                    )}
                </svg>
                <input type="range" min={0} max={lastQuarter} value={selection.quarter}
                    aria-label={t("chooseQuarter")} aria-valuetext={quarter}
                    onChange={event => setSelection({ ...selection, quarter: event.currentTarget.valueAsNumber })} />
            </div>
            <div className={styles.summary} aria-live="polite">
                {difference !== null && point.fair !== null && <>
                    <p>{difference === 0 ? t("equal") :
                        t.rich(difference > 0 ? "higher" : "lower", {
                            amount: money(Math.abs(difference)),
                            strong: chunks => <strong>{chunks}</strong>,
                        })}</p>
                    <small>{t("basis", { eps: money(point.fair / 10) })}</small>
                </>}
            </div>
        </article>
    );
}

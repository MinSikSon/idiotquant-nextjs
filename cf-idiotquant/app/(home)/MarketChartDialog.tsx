"use client";

import { useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Line, LineChart, ReferenceArea, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatGrowth, type DollarHistory, type DollarRates, type MoneyGrowth, type MoneySupply } from "./marketData";
import styles from "./marketIndicators.module.css";

type Point = { time: string; value: number; amount?: number };
type Period = "y1" | "y3" | "y10" | "all";
type Chart = {
    caption: string;
    big: string;
    detail: (points: Point[]) => string;
    source: string;
    points: (years: number) => Point[];
    format: (value: number) => string;
    tick: (value: number) => string;
    reference: { y: number; dashed: boolean };
    currency?: "krw" | "usd";
};

const tabs = ["fx", "kr", "us"] as const;
const periods: { key: Period; years: number }[] = [
    { key: "y1", years: 1 },
    { key: "y3", years: 3 },
    { key: "y10", years: 10 },
    { key: "all", years: Infinity },
];

const rate = new Intl.NumberFormat("ko-KR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const wholeRate = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 0 });
const trillions = new Intl.NumberFormat("ko-KR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function since(points: Point[], years: number) {
    const last = points.at(-1);
    if (!last || years === Infinity) return points;
    const start = `${Number(last.time.slice(0, 4)) - years}${last.time.slice(4)}`;
    return points.filter(({ time }) => time > start);
}

function shortTime(time: string) {
    return time.slice(2).replaceAll("-", ".");
}

function extremes(points: Point[]) {
    return points.reduce(({ high, low }, point) => ({
        high: point.value > high.value ? point : high,
        low: point.value < low.value ? point : low,
    }), { high: points[0], low: points[0] });
}

export default function MarketChartDialog({ dollars, history, supply, children }: {
    dollars: DollarRates;
    history: DollarHistory;
    supply: MoneySupply;
    children: ReactNode;
}) {
    const t = useTranslations("marketTicker");
    const dialog = useRef<HTMLDialogElement>(null);
    const [tab, setTab] = useState<typeof tabs[number]>("fx");
    const [period, setPeriod] = useState<Period>("y3");
    const [base, setBase] = useState<string | null>(null);
    const close = () => dialog.current?.close();

    const growthChart = (code: "kr" | "us", series: MoneyGrowth[]): Chart | null => {
        const latest = series.at(-1);
        if (!latest) return null;
        const points = series.map(({ month, yoy, amount }) => ({ time: month, value: yoy, amount }));
        return {
            caption: t("yoyTitle", { country: t(code === "kr" ? "korea" : "usa"), year: latest.month.slice(0, 4), month: Number(latest.month.slice(5)) }),
            big: formatGrowth(latest.yoy),
            detail: (shown) => `${t(code === "kr" ? "amountKrw" : "amountUsd", { amount: trillions.format(latest.amount / 1000) })} · ${t("periodAverage", { value: formatGrowth(shown.reduce((sum, { value }) => sum + value, 0) / shown.length) })}`,
            source: t(code === "kr" ? "krSource" : "usSource"),
            points: (years) => since(points, years),
            format: formatGrowth,
            tick: (value) => `${value}%`,
            reference: { y: 0, dashed: false },
            currency: code === "kr" ? "krw" : "usd",
        };
    };
    const charts: Record<typeof tabs[number], Chart | null> = {
        fx: {
            caption: t("fxTitle", { date: dollars.date }),
            big: rate.format(dollars.rate),
            detail: () => t("fxVersusAverage", {
                average: rate.format(dollars.average),
                percent: `${rate.format(Math.abs(dollars.rate - dollars.average) / dollars.average * 100)}%`,
                direction: dollars.rate < dollars.average ? "below" : "above",
            }),
            source: t("fxChartSource"),
            points: (years) => since(
                (years <= 3 ? history.daily : history.monthly).map(({ date, rate }) => ({ time: date, value: rate })),
                years,
            ),
            format: (value) => rate.format(value),
            tick: (value) => wholeRate.format(value),
            reference: { y: dollars.average, dashed: true },
        },
        kr: growthChart("kr", supply.kr),
        us: growthChart("us", supply.us),
    };
    const chart = charts[tab];
    const points = chart?.points(periods.find(({ key }) => key === period)!.years) ?? [];
    const { high, low } = extremes(points);
    const latest = points.at(-1);
    const baseline = chart?.currency && points.length > 1 ? points.find(({ time }) => time === base) ?? points[0] : undefined;
    const share = baseline?.amount && latest?.amount ? baseline.amount / latest.amount * 100 : undefined;

    return <>
        <button type="button" className={styles.open} aria-haspopup="dialog" aria-label={t("openChart")}
            onClick={() => dialog.current?.showModal()}>
            {children}
        </button>
        <dialog ref={dialog} className={styles.dialog} aria-labelledby="market-chart-title"
            onClick={(event) => { if (event.target === dialog.current) close(); }}>
            <div className={styles.dialogInner}>
                <div className={styles.dialogHead}>
                    <h2 id="market-chart-title">{t("dialogTitle")}</h2>
                    <button type="button" aria-label={t("close")} onClick={close}>
                        <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
                    </button>
                </div>
                <div className={styles.tabs} role="tablist">
                    {tabs.map((key) => (
                        <button key={key} type="button" role="tab" aria-selected={key === tab} onClick={() => { setTab(key); setBase(null); }}>
                            {t(key === "fx" ? "usdKrw" : key === "kr" ? "krM2" : "usM2")}
                        </button>
                    ))}
                </div>
                {chart ? <div role="tabpanel">
                    <p className={styles.caption}>{chart.caption}</p>
                    <p className={styles.big}>{chart.big}</p>
                    <p className={styles.caption}>{chart.detail(points)}</p>
                    <div className={styles.periods}>
                        {periods.map(({ key }) => (
                            <button key={key} type="button" aria-pressed={key === period} onClick={() => { setPeriod(key); setBase(null); }}>{t(key)}</button>
                        ))}
                    </div>
                    {points.length ? <>
                        <div className={styles.chart}>
                            <ResponsiveContainer width="100%" height={200}>
                                <LineChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
                                    style={baseline ? { cursor: "pointer" } : undefined}
                                    onClick={baseline ? ({ activeLabel }) => { if (activeLabel) setBase(activeLabel); } : undefined}>
                                    <XAxis dataKey="time" tickFormatter={(time: string) => shortTime(time.slice(0, 7))} minTickGap={28} tickLine={false} axisLine={false} />
                                    <YAxis width={44} domain={["auto", "auto"]} tickFormatter={chart.tick} tickLine={false} axisLine={false} />
                                    <ReferenceLine y={chart.reference.y} {...chart.reference.dashed
                                        ? { stroke: "var(--service-action)", strokeDasharray: "3 3" }
                                        : { stroke: "currentColor", strokeOpacity: 0.45 }} />
                                    {baseline && latest && <>
                                        <ReferenceArea x1={baseline.time} x2={latest.time} fill="var(--service-action)" fillOpacity={0.1} stroke="none" />
                                        <ReferenceLine x={baseline.time} stroke="var(--service-action)" strokeDasharray="3 3" />
                                        <ReferenceDot x={baseline.time} y={baseline.value} r={4} fill="var(--service-action)" stroke="none" />
                                    </>}
                                    <Tooltip formatter={(value) => [chart.format(Number(value)), t(tab === "fx" ? "usdKrw" : "yoy")]} />
                                    <Line type="monotone" dataKey="value" stroke="currentColor" strokeWidth={1.6} dot={false} isAnimationActive={false} />
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                        <p className={styles.stats}>
                            <span className={styles.label}>{t("high")}</span> <b>{chart.format(high.value)}</b> {shortTime(high.time)}
                            <span className={styles.label}>{t("low")}</span> <b>{chart.format(low.value)}</b> {shortTime(low.time)}
                        </p>
                        {baseline?.amount && latest?.amount && share !== undefined && <div className={styles.dilution}>
                            <p className={styles.caption}>{t("dilutionTitle", { year: baseline.time.slice(0, 4), month: Number(baseline.time.slice(5)) })}</p>
                            <p className={styles.dilutionValue}>
                                {formatGrowth(share - 100)}
                                <small>{t("dilutionRatio", { ratio: trillions.format(latest.amount / baseline.amount) })}</small>
                            </p>
                            <div className={styles.shareBar}><i style={{ width: `${Math.min(share, 100)}%` }} /></div>
                            <p>{t(chart.currency === "krw" ? "dilutionDetailKrw" : "dilutionDetailUsd", {
                                from: trillions.format(baseline.amount / 1000),
                                to: trillions.format(latest.amount / 1000),
                                share: trillions.format(share),
                                direction: latest.amount >= baseline.amount ? "up" : "down",
                            })}</p>
                            <p className={styles.dilutionHint}>{t("dilutionHint")}</p>
                        </div>}
                    </> : <p className={styles.caption}>{t("unavailable")}</p>}
                    <p className={styles.source}>{chart.source}</p>
                </div> : <p className={styles.caption}>{t("unavailable")}</p>}
            </div>
        </dialog>
    </>;
}

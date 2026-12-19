"use client";

import { useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatGrowth, type MoneyGrowth, type MoneySupply } from "./marketData";
import styles from "./marketIndicators.module.css";

const countries = ["kr", "us"] as const;
const periods = [
    { key: "y1", months: 12 },
    { key: "y3", months: 36 },
    { key: "y10", months: 120 },
    { key: "all", months: Infinity },
] as const;

const trillions = new Intl.NumberFormat("ko-KR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function shortMonth(month: string) {
    return `${month.slice(2, 4)}.${month.slice(5)}`;
}

function extremes(points: MoneyGrowth[]) {
    return points.reduce(({ high, low }, point) => ({
        high: point.yoy > high.yoy ? point : high,
        low: point.yoy < low.yoy ? point : low,
    }), { high: points[0], low: points[0] });
}

export default function MoneySupplyDialog({ supply, children }: { supply: MoneySupply; children: ReactNode }) {
    const t = useTranslations("marketTicker");
    const dialog = useRef<HTMLDialogElement>(null);
    const [country, setCountry] = useState<typeof countries[number]>(supply.kr.length ? "kr" : "us");
    const [period, setPeriod] = useState<typeof periods[number]["key"]>("y10");
    const series = supply[country];
    const points = series.slice(-periods.find(({ key }) => key === period)!.months);
    const latest = series.at(-1);
    const { high, low } = extremes(points);
    const close = () => dialog.current?.close();

    return <>
        <button type="button" className={styles.open} aria-haspopup="dialog" aria-label={t("openChart")}
            onClick={() => dialog.current?.showModal()}>
            {children}
        </button>
        <dialog ref={dialog} className={styles.dialog} aria-labelledby="money-supply-title"
            onClick={(event) => { if (event.target === dialog.current) close(); }}>
            <div className={styles.dialogInner}>
                <div className={styles.dialogHead}>
                    <h2 id="money-supply-title">{t("dialogTitle")}</h2>
                    <button type="button" aria-label={t("close")} onClick={close}>
                        <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
                    </button>
                </div>
                <div className={styles.tabs} role="tablist">
                    {countries.map((code) => (
                        <button key={code} type="button" role="tab" aria-selected={code === country} onClick={() => setCountry(code)}>
                            {t(code === "kr" ? "korea" : "usa")}
                        </button>
                    ))}
                </div>
                {latest ? <div role="tabpanel">
                    <p className={styles.caption}>
                        {t("yoyTitle", { country: t(country === "kr" ? "korea" : "usa"), year: latest.month.slice(0, 4), month: Number(latest.month.slice(5)) })}
                    </p>
                    <p className={styles.big}>{formatGrowth(latest.yoy)}</p>
                    <p className={styles.caption}>
                        {t(country === "kr" ? "amountKrw" : "amountUsd", { amount: trillions.format(latest.amount / 1000) })}
                        {" · "}
                        {t("periodAverage", { value: formatGrowth(points.reduce((sum, { yoy }) => sum + yoy, 0) / points.length) })}
                    </p>
                    <div className={styles.periods}>
                        {periods.map(({ key }) => (
                            <button key={key} type="button" aria-pressed={key === period} onClick={() => setPeriod(key)}>{t(key)}</button>
                        ))}
                    </div>
                    <div className={styles.chart}>
                        <ResponsiveContainer width="100%" height={200}>
                            <LineChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                                <XAxis dataKey="month" tickFormatter={shortMonth} minTickGap={28} tickLine={false} axisLine={false} />
                                <YAxis width={40} tickFormatter={(value: number) => `${value}%`} tickLine={false} axisLine={false} />
                                <ReferenceLine y={0} stroke="currentColor" strokeOpacity={0.45} />
                                <Tooltip formatter={(value) => [formatGrowth(Number(value)), t("yoy")]} />
                                <Line type="monotone" dataKey="yoy" stroke="currentColor" strokeWidth={1.6} dot={false} isAnimationActive={false} />
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                    <p className={styles.stats}>
                        <span className={styles.label}>{t("high")}</span> <b>{formatGrowth(high.yoy)}</b> {shortMonth(high.month)}
                        <span className={styles.label}>{t("low")}</span> <b>{formatGrowth(low.yoy)}</b> {shortMonth(low.month)}
                    </p>
                    <p className={styles.source}>{t(country === "kr" ? "krSource" : "usSource")}</p>
                </div> : <p className={styles.caption}>{t("unavailable")}</p>}
            </div>
        </dialog>
    </>;
}

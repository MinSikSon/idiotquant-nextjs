"use client";

import Image from "next/image";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { latestCompletedQuarter, seoulDate } from "@/lib/utils/newsletterValuation";
import { sampleSnapshots, sampleStocks } from "../../newsletter/historySample";
import styles from "./mailing.module.css";

const series = [
    { key: "price", label: "주가", color: "var(--mail-price)", dash: undefined },
    { key: "SRIM", label: "S-RIM", color: "var(--mail-srim)", dash: undefined },
    { key: "PER", label: "PER", color: "var(--mail-per)", dash: "6 3" },
    { key: "NCAV", label: "NCAV", color: "var(--mail-ncav)", dash: "2 3" },
] as const;

const end = latestCompletedQuarter(seoulDate());
const stocks = [sampleStocks[0], sampleStocks[1], sampleStocks[3]].map(stock => ({
    ...stock,
    quarters: sampleSnapshots(stock, end).slice(-12),
    currency: new Intl.NumberFormat(stock.market === "US" ? "en-US" : "ko-KR", {
        style: "currency", currency: stock.market === "US" ? "USD" : "KRW",
    }),
}));

function quarter(date: string) {
    return Math.ceil(Number(date.slice(5, 7)) / 3);
}

export default function MailingChartPreview() {
    const first = stocks[0].quarters[0].date;
    return (
        <article className={styles.chartMail} aria-label="아침 종목 메일 예시">
            <p className={styles.mailSubject}>[IdiotQuant] 3년간 주가와 적정가 · {stocks.length}종목</p>
            <div className={styles.mailPaper}>
                <header className={styles.mailHeading}>
                    <div>
                        <h2>3년간 주가와 적정가</h2>
                        <p>{first.slice(0, 4)}년 {quarter(first)}분기~{end.slice(0, 4)}년 {quarter(end)}분기 · 분기별</p>
                    </div>
                    <Image src="/images/onboarding/newsletter-coyote.webp" width={50} height={55} alt="" />
                </header>
                <ul className={styles.mailLegend} aria-label="차트 범례">
                    {series.map(({ key, label, color, dash }) => <li key={key}>
                        <i aria-hidden style={{ borderColor: color, borderStyle: dash ? "dashed" : "solid" }} />{label}
                    </li>)}
                </ul>
                <div className={styles.mailCharts}>
                    {stocks.map(({ ticker, name, market, quarters, currency }) => {
                        const latest = quarters[quarters.length - 1];
                        const points = quarters.map(({ date, price, models }) => ({
                            date: `${date.slice(2, 4)} Q${quarter(date)}`,
                            price,
                            ...Object.fromEntries(models.map(model => [model.label, model.targetPrice])),
                        }));

                        return <section key={ticker} className={styles.mailStock} aria-label={`${name} 적정가 비교`}>
                            <div className={styles.mailQuote}>
                                <h3>{name} <span>{ticker}</span></h3>
                                <p>분기말 주가 <strong>{currency.format(latest.price)}</strong></p>
                            </div>
                            <div className={styles.mailPlot} role="img" aria-label={`${name} 최근 12개 분기 주가와 전략별 적정가 추이`}>
                                <ResponsiveContainer width="100%" height="100%">
                                    <LineChart data={points} margin={{ top: 8, right: 13, bottom: 0, left: 0 }} accessibilityLayer={false}>
                                        <CartesianGrid vertical={false} stroke="var(--mail-grid)" />
                                        <XAxis dataKey="date" ticks={[0, 4, 8, 11].map(index => points[index].date)}
                                            tick={{ fontSize: 11, fill: "var(--mail-muted)" }} tickLine={false} axisLine={false} />
                                        <YAxis width={39} tickCount={4} domain={["auto", "auto"]} tickLine={false} axisLine={false}
                                            tick={{ fontSize: 11, fill: "var(--mail-muted)" }}
                                            tickFormatter={value => market === "US" ? `$${value}` : `${value / 10000}만`} />
                                        {series.map(({ key, label, color, dash }) => <Line key={key} dataKey={key} name={label}
                                            stroke={color} strokeWidth={key === "price" ? 2.5 : 1.75} strokeDasharray={dash}
                                            isAnimationActive={false}
                                            dot={({ index, cx, cy }) => index === points.length - 1
                                                ? <circle key={index} cx={cx} cy={cy} r={3} fill={color} />
                                                : <g key={index} />} />)}
                                    </LineChart>
                                </ResponsiveContainer>
                            </div>
                            <ul className={styles.mailValues} aria-label="최근 분기 적정가와 주가 대비 차이">
                                {latest.models.map(({ label, targetPrice, gapPercent }) => {
                                    const model = series.find(entry => entry.key === label);
                                    if (targetPrice === null || gapPercent === null || !model) return null;
                                    const percent = `${gapPercent > 0 ? "+" : ""}${gapPercent.toFixed(1)}%`.replace("-", "−");
                                    return <li key={label}>
                                        <i aria-hidden style={{ borderColor: model.color, borderStyle: model.dash ? "dashed" : "solid" }} />
                                        {model.label} <strong>{currency.format(targetPrice)}</strong> <span>({percent})</span>
                                    </li>;
                                })}
                            </ul>
                        </section>;
                    })}
                </div>
                <footer className={styles.mailFoot}>가상 가격 · 차이율은 분기말 주가 기준</footer>
            </div>
        </article>
    );
}

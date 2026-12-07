"use client";

import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { latestCompletedQuarter, seoulDate } from "@/lib/utils/newsletterValuation";
import { sampleSnapshots, sampleStocks } from "./historySample";
import styles from "./mailing.module.css";

const series = [
    { key: "price", label: "", color: "var(--mail-price)", dash: undefined },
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
    const t = useTranslations("mailingPreview");
    const locale = useLocale();
    const compact = new Intl.NumberFormat(locale, { notation: "compact" });
    const label = (key: string, fallback: string) => key === "price" ? t("price") : fallback;
    const first = stocks[0].quarters[0].date;
    return (
        <article className={styles.chartMail} aria-label={t("label")}>
            <p className={styles.mailSubject}>{t("subject", { count: stocks.length })}</p>
            <div className={styles.mailPaper}>
                <header className={styles.mailHeading}>
                    <div>
                        <h2>{t("heading")}</h2>
                        <p>{t("period", { startYear: first.slice(0, 4), startQuarter: quarter(first), endYear: end.slice(0, 4), endQuarter: quarter(end) })}</p>
                    </div>
                    <Image src="/images/onboarding/newsletter-coyote.webp" width={50} height={55} alt="" />
                </header>
                <ul className={styles.mailLegend} aria-label={t("legend")}>
                    {series.map(({ key, label: text, color, dash }) => <li key={key}>
                        <i aria-hidden style={{ borderColor: color, borderStyle: dash ? "dashed" : "solid" }} />{label(key, text)}
                    </li>)}
                </ul>
                <div className={styles.mailCharts}>
                    {stocks.map(({ ticker, market, quarters, currency }) => {
                        const name = t(`name${ticker as "005930" | "000660" | "NVDA"}`);
                        const latest = quarters[quarters.length - 1];
                        const points = quarters.map(({ date, price, models }) => ({
                            date: `${date.slice(2, 4)} Q${quarter(date)}`,
                            price,
                            ...Object.fromEntries(models.map(model => [model.label, model.targetPrice])),
                        }));

                        return <section key={ticker} className={styles.mailStock} aria-label={t("stock", { name })}>
                            <div className={styles.mailQuote}>
                                <h3>{name} <span>{ticker}</span></h3>
                                <p>{t("quarterEndPrice")} <strong>{currency.format(latest.price)}</strong></p>
                            </div>
                            <div className={styles.mailPlot} role="img" aria-label={t("plot", { name })}>
                                <ResponsiveContainer width="100%" height="100%">
                                    <LineChart data={points} margin={{ top: 8, right: 13, bottom: 0, left: 0 }} accessibilityLayer={false}>
                                        <CartesianGrid vertical={false} stroke="var(--mail-grid)" />
                                        <XAxis dataKey="date" ticks={[0, 4, 8, 11].map(index => points[index].date)}
                                            tick={{ fontSize: 11, fill: "var(--mail-muted)" }} tickLine={false} axisLine={false} />
                                        <YAxis width={39} tickCount={4} domain={["auto", "auto"]} tickLine={false} axisLine={false}
                                            tick={{ fontSize: 11, fill: "var(--mail-muted)" }}
                                            tickFormatter={value => market === "US" ? `$${value}` : compact.format(value)} />
                                        {series.map(({ key, label: text, color, dash }) => <Line key={key} dataKey={key} name={label(key, text)}
                                            stroke={color} strokeWidth={key === "price" ? 2.5 : 1.75} strokeDasharray={dash}
                                            isAnimationActive={false}
                                            dot={({ index, cx, cy }) => index === points.length - 1
                                                ? <circle key={index} cx={cx} cy={cy} r={3} fill={color} />
                                                : <g key={index} />} />)}
                                    </LineChart>
                                </ResponsiveContainer>
                            </div>
                            <ul className={styles.mailValues} aria-label={t("values")}>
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
                <footer className={styles.mailFoot}>{t("footer")}</footer>
            </div>
        </article>
    );
}

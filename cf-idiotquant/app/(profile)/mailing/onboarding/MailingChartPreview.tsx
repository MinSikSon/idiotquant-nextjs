"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { buildTreeView, EMPTY_BUILD, spentPoints, BUILD_POINTS } from "@/app/(screener)/screener/build";
import { useBuildText } from "@/app/(screener)/screener/buildText";
import { latestCompletedQuarter, seoulDate } from "@/lib/utils/newsletterValuation";
import { sampleSnapshots, sampleStocks } from "./historySample";
import { BuildTree, Pips } from "./BuildTree";
import styles from "./mailing.module.css";

// 실제 메일과 같은 모양을 보여 주려고 고정한 예시 빌드와 종목별 순위·점수.
const build = { ...EMPTY_BUILD, pbr: 2, per: 2, ncav: 2, profit: 1 };
const trees = buildTreeView(build);
const nodes = new Map(trees.flatMap(tree => tree.tiers.flat()).map(node => [node.id, node]));
const picks = [
    { stock: sampleStocks[0], score: 96, tops: [4, 12, 21] },
    { stock: sampleStocks[1], score: 91, tops: [9, 15, 33] },
    { stock: sampleStocks[3], score: 88, tops: [6, 18, 40] },
];
const end = latestCompletedQuarter(seoulDate());
const stocks = picks.map(({ stock, score, tops }) => ({
    ...stock, score, tops,
    quarters: sampleSnapshots(stock, end).slice(-12),
    currency: new Intl.NumberFormat(stock.market === "US" ? "en-US" : "ko-KR", {
        style: "currency", currency: stock.market === "US" ? "USD" : "KRW",
    }),
}));
const modelNames: Record<string, string> = { SRIM: "S-RIM", PER: "PER", NCAV: "NCAV" };
const signed = (value: number, digits: number) =>
    `${value > 0 ? "+" : ""}${value.toFixed(digits)}%`.replace("-", "−");
const quarterOf = (date: string) => Math.ceil(Number(date.slice(5, 7)) / 3);

type Quarter = (typeof stocks)[number]["quarters"][number];

/** 메일 PNG 와 같은 규칙: 굵은 주가 선, 적정가 최저~최고 띠, 세로 끝은 주가 최고값과 적정가 중간값의 중앙값 중 큰 값의 1.25배. */
function BandChart({ quarters, label }: { quarters: Quarter[]; label: string }) {
    const width = 720, height = 200;
    const bands = quarters.map(({ models }) => {
        const values = models.map(model => model.targetPrice).filter((value): value is number => value !== null).sort((a, b) => a - b);
        return { low: values[0], high: values.at(-1)!, mid: values[Math.floor((values.length - 1) / 2)] };
    });
    const mids = bands.map(band => band.mid).sort((a, b) => a - b);
    const top = Math.max(...quarters.map(quarter => quarter.price), mids[Math.floor((mids.length - 1) / 2)]) * 1.25;
    const x = (index: number) => 12 + index * (width - 44) / (quarters.length - 1);
    const y = (value: number) => 12 + (1 - Math.min(value, top) / top) * (height - 24);
    const band = [...bands.map((b, i) => `${x(i)},${y(b.high)}`), ...bands.map((b, i) => `${x(i)},${y(b.low)}`).reverse()].join(" ");
    const price = quarters.map((quarter, i) => `${x(i)},${y(quarter.price)}`).join(" ");
    const last = quarters.length - 1;
    return <svg className={styles.mailBand} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
        {[0, 1 / 3, 2 / 3].map(share => <line key={share} x1={0} x2={width} y1={y(top * share)} y2={y(top * share)} className={styles.mailGrid} />)}
        <polygon points={band} className={styles.mailBandArea} />
        <polyline points={price} className={styles.mailPrice} />
        <circle cx={x(last)} cy={y(quarters[last].price)} r={6} className={styles.mailLast} />
    </svg>;
}

export default function MailingChartPreview() {
    const t = useTranslations("mailingPreview");
    const buildText = useBuildText("KR");
    const first = stocks[0].quarters[0].date;
    const quarter = (date: string) => t("quarter", { year: date.slice(2, 4), quarter: quarterOf(date) });
    const spent = spentPoints(build);
    return (
        <article className={styles.chartMail} aria-label={t("label")}>
            <p className={styles.mailSubject}>{t("subject", { count: stocks.length })}</p>
            <div className={styles.mailPaper}>
                <header className={styles.mailHeading}>
                    <div>
                        <p>{t("kicker")} · {t("period", { startYear: first.slice(0, 4), startQuarter: quarterOf(first), endYear: end.slice(0, 4), endQuarter: quarterOf(end) })}</p>
                        <h2><mark>{buildText.buildName(build)}</mark></h2>
                        <p>{t("intro", { count: stocks.length })}</p>
                    </div>
                    <Image src="/images/onboarding/newsletter-coyote.webp" width={50} height={55} alt="" />
                </header>

                <section className={styles.mailBuild} aria-label={t("myBuild")}>
                    <div className={styles.mailBuildHead}>
                        <h3>{t("myBuild")}</h3>
                        <p>{t("points")} <span aria-label={`${spent}/${BUILD_POINTS}`}>{Array.from({ length: BUILD_POINTS }, (_, i) =>
                            <i key={i} aria-hidden="true" data-on={i < spent} />)}</span></p>
                    </div>
                    <BuildTree trees={trees.map(tree => ({ ...tree, ...buildText.tree(tree.id),
                        tiers: tree.tiers.map(tier => tier.map(node => ({ ...node, icon: buildText.icon(node.id) }))) }))} />
                </section>

                <h3 className={styles.mailToday}>{t("today", { count: stocks.length })} <small>{t("byScore")}</small></h3>
                <p className={styles.mailNote}>{t("chartNote")}</p>
                {stocks.map(({ ticker, quarters, currency, score, tops }, rank) => {
                    const name = t(`name${ticker as "005930" | "000660" | "NVDA"}`);
                    const latest = quarters[quarters.length - 1];
                    const targets = latest.models.map(model => model.targetPrice!).sort((a, b) => a - b);
                    const gap = (targets[1] / latest.price - 1) * 100;
                    const skills = [
                        ...(["pbr", "per", "ncav"] as const).map((id, i) => ({ id, text: t("top", { percent: tops[i] }), ranked: true })),
                        { id: "profit" as const, text: t("pass"), ranked: false },
                    ];
                    return <section key={ticker} className={styles.mailCard} aria-label={t("stock", { name })}>
                        <div className={styles.mailQuote}>
                            <b data-first={rank === 0}>{rank + 1}</b>
                            <div>
                                <h4>{name} <span>{ticker}</span></h4>
                                <p>{t("quarterPrice")} <strong>{currency.format(latest.price)}</strong> · {t("score")} <em>{score}</em></p>
                            </div>
                        </div>
                        <ul className={styles.mailSkills}>
                            {skills.map(({ id, text, ranked }) => {
                                const node = nodes.get(id)!;
                                return <li key={id} data-ranked={ranked}>
                                    <i>{buildText.icon(id)}</i>
                                    <Pips level={node.level} max={node.max} />
                                    <span>{text}</span>
                                </li>;
                            })}
                        </ul>
                        <p className={styles.mailLegend}><i aria-hidden="true" /> {t("price")} <s aria-hidden="true" /> {t("band")}</p>
                        <BandChart quarters={quarters} label={t("plot", { name })} />
                        <p className={styles.mailAxis}><span>{quarter(first)}</span><span>{quarter(end)}</span></p>
                        <p className={styles.mailGap}><span>{t("gap")}</span><strong>{signed(gap, 0)}</strong></p>
                        <p className={styles.mailValues} aria-label={t("values")}>
                            {latest.models.map(({ label, targetPrice, gapPercent }) =>
                                `${modelNames[label]} ${currency.format(targetPrice!)} (${signed(gapPercent!, 1)})`).join(" · ")}
                        </p>
                    </section>;
                })}
                <footer className={styles.mailFoot}>{t("footer")}</footer>
            </div>
        </article>
    );
}

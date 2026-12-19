import { Fragment } from "react";
import { dollarSources, formatGrowth, getDollarHistory, getDollarRates, getGoldPrice, getMoneySupply, type DollarHistory, type MoneySupply } from "./marketData";
import HeaderSlot from "./HeaderSlot";
import MarketChartDialog from "./MarketChartDialog";
import styles from "./marketIndicators.module.css";
import { useTranslations } from "next-intl";

const format = new Intl.NumberFormat("ko-KR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
});

const goldTime = new Intl.DateTimeFormat("ko-KR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Asia/Seoul",
});

function percent(from: number, to: number) {
    return `${format.format(Math.abs((to - from) / from) * 100)}%`;
}

function TrendMark({ up }: { up: boolean }) {
    return (
        <svg className={styles.mark} viewBox="0 0 16 16" aria-hidden="true">
            {up ? <>
                <path d="M8 1.6v1.8M3.4 3.6l1.2 1.2M12.6 3.6l-1.2 1.2" className={styles.rays} />
                <circle cx="8" cy="8.4" r="3.2" />
            </> : <>
                <path d="M4.8 12a3.2 3.2 0 0 1 6.4 0z" />
                <path d="M5 14.2h6M6.5 15.6h3" className={styles.rays} />
            </>}
            <path d="M1 12h14" className={styles.horizon} />
        </svg>
    );
}

function AverageGauge({ rate, average }: { rate: number; average: number }) {
    const shift = Math.max(-1, Math.min(1, (rate - average) / average / 0.1)) * 5;
    return (
        <svg className={styles.gauge} viewBox="0 0 22 16" aria-hidden="true">
            <circle cx="8" cy="8" r="5" className={styles.average} />
            <circle cx={13 + shift} cy="8" r="2" />
        </svg>
    );
}

export function MarketTicker({ dollars, gold, history, supply, pending = false }: {
    dollars?: Awaited<ReturnType<typeof getDollarRates>>;
    gold?: Awaited<ReturnType<typeof getGoldPrice>>;
    history?: DollarHistory;
    supply?: MoneySupply;
    pending?: boolean;
}) {
    const t = useTranslations("marketTicker");
    const missing = pending ? t("loading") : t("unavailable");
    const previous = dollars?.previousRate;
    const dollarChange = dollars && previous !== undefined && dollars.rate !== previous && (
        <span className={dollars.rate > previous ? styles.up : styles.down}>
            <TrendMark up={dollars.rate > previous} />
            <span className="sr-only">{dollars.rate > previous ? t("up") : t("down")}</span>
            {format.format(Math.abs(dollars.rate - previous))} {dollars.rate > previous ? "+" : "-"}{percent(previous, dollars.rate)}
        </span>
    );
    const averageGap = dollars && (
        <span className={styles.note}>
            <AverageGauge rate={dollars.rate} average={dollars.average} />
            {t(dollars.rate < dollars.average ? "belowAverage" : "aboveAverage", { percent: percent(dollars.average, dollars.rate) })}
        </span>
    );
    const price = (value?: number) => <span className={styles.price}>{value === undefined ? missing : format.format(value)}</span>;
    const growth = (["kr", "us"] as const).map((code) => {
        const latest = supply?.[code].at(-1);
        return <Fragment key={code}>
            <span className={styles.label}>{t(code)}</span>
            <span className={styles.price}>{latest ? formatGrowth(latest.yoy) : missing}</span>
            {latest && <span className={styles.note}>{t("month", { month: Number(latest.month.slice(5)) })}</span>}
        </Fragment>;
    });
    const items = [
        { label: t("usdKrw"), content: <>{price(dollars?.rate)}{dollarChange}</> },
        { label: t("average"), content: <>{price(dollars?.average)}{averageGap}</> },
        { label: t("gold"), content: price(gold?.price) },
        { label: t("m2"), content: growth },
    ];
    const source = dollars?.source ?? "fred";
    const sources = [
        `${t("fxSource", { name: source === "fed" ? t("fed") : dollarSources[source].name })}${dollars ? ` ${t("fxDetail", { date: dollars.date, saved: String(Boolean(dollars.saved)), start: dollars.startDate })}` : ""}`,
        `${t("goldSource")}${gold ? ` ${t("goldTime", { time: goldTime.format(new Date(gold.date)) })}` : ""}`,
        t("m2Source"),
    ].join("\n");

    const list = items.map(({ label, content }) => (
        <span className={styles.item} key={label}>
            <span className={styles.label}>{label}</span>
            {content}
        </span>
    ));
    const track = <div className={styles.track}>
        <div className={styles.run}>{list}</div>
        <div className={styles.run} aria-hidden="true">{list}</div>
    </div>;

    return (
        <HeaderSlot>
            <section className={styles.ticker} aria-label={t("label")} aria-busy={pending} title={sources}>
                {dollars && history && supply
                    ? <MarketChartDialog dollars={dollars} history={history} supply={supply}>{track}</MarketChartDialog>
                    : track}
            </section>
        </HeaderSlot>
    );
}

export default async function HomeMarketIndicators() {
    const [dollars, gold, history, supply] = await Promise.all([getDollarRates(), getGoldPrice(), getDollarHistory(), getMoneySupply()]);
    return <MarketTicker dollars={dollars} gold={gold} history={history} supply={supply} />;
}

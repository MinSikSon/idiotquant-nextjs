import { dollarSources, getDollarRates, getGoldPrice } from "./marketData";
import HeaderSlot from "./HeaderSlot";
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

// 지평선(y=12)을 글자 기준선에 맞춘다. 오르면 해가 뜨고, 내리면 해가 잠긴다.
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

// 금색 점선 원이 3년 평균, 점이 현재 환율이다. 평균보다 낮으면 원 안쪽, 높으면 바깥쪽에 놓인다(±10%가 반지름).
function AverageGauge({ rate, average }: { rate: number; average: number }) {
    const shift = Math.max(-1, Math.min(1, (rate - average) / average / 0.1)) * 5;
    return (
        <svg className={styles.gauge} viewBox="0 0 22 16" aria-hidden="true">
            <circle cx="8" cy="8" r="5" className={styles.average} />
            <circle cx={13 + shift} cy="8" r="2" />
        </svg>
    );
}

export function MarketTicker({ dollars, gold, pending = false }: {
    dollars?: Awaited<ReturnType<typeof getDollarRates>>;
    gold?: Awaited<ReturnType<typeof getGoldPrice>>;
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
    const items = [
        { label: t("usdKrw"), value: dollars?.rate, extra: dollarChange },
        { label: t("average"), value: dollars?.average, extra: averageGap },
        { label: t("gold"), value: gold?.price },
    ];
    const source = dollars?.source ?? "fred";
    const sources = [
        `${t("fxSource", { name: source === "fed" ? t("fed") : dollarSources[source].name })}${dollars ? ` ${t("fxDetail", { date: dollars.date, saved: String(Boolean(dollars.saved)), start: dollars.startDate })}` : ""}`,
        `${t("goldSource")}${gold ? ` ${t("goldTime", { time: goldTime.format(new Date(gold.date)) })}` : ""}`,
    ].join("\n");

    const list = items.map(({ label, value, extra }) => (
        <span className={styles.item} key={label}>
            <span className={styles.label}>{label}</span>
            <span className={styles.price}>{value === undefined ? missing : format.format(value)}</span>
            {extra}
        </span>
    ));

    return (
        <HeaderSlot>
            <section className={styles.ticker} aria-label={t("label")} aria-busy={pending} title={sources}>
                <div className={styles.track}>
                    <div className={styles.run}>{list}</div>
                    <div className={styles.run} aria-hidden="true">{list}</div>
                </div>
            </section>
        </HeaderSlot>
    );
}

export default async function HomeMarketIndicators() {
    const [dollars, gold] = await Promise.all([getDollarRates(), getGoldPrice()]);
    return <MarketTicker dollars={dollars} gold={gold} />;
}

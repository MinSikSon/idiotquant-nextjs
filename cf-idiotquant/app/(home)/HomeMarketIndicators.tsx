import { dollarSources, getDollarRates, getGoldPrice } from "./marketData";
import HeaderSlot from "./HeaderSlot";
import styles from "./marketIndicators.module.css";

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

export function MarketTicker({ dollars, gold, pending = false }: {
    dollars?: Awaited<ReturnType<typeof getDollarRates>>;
    gold?: Awaited<ReturnType<typeof getGoldPrice>>;
    pending?: boolean;
}) {
    const missing = pending ? "조회 중" : "조회 불가";
    const previous = dollars?.previousRate;
    const dollarChange = dollars && previous !== undefined && dollars.rate !== previous && (
        <span className={dollars.rate > previous ? styles.up : styles.down}>
            {dollars.rate > previous ? "▲" : "▼"}{format.format(Math.abs(dollars.rate - previous))} {dollars.rate > previous ? "+" : "-"}{percent(previous, dollars.rate)}
        </span>
    );
    const averageGap = dollars && (
        <span className={styles.note}>현재 환율 {percent(dollars.average, dollars.rate)} {dollars.rate < dollars.average ? "낮음" : "높음"}</span>
    );
    const items = [
        { label: "원·달러", value: dollars?.rate, extra: dollarChange },
        { label: "3년평균", value: dollars?.average, extra: averageGap },
        { label: "금 USD/oz", value: gold?.price },
    ];
    const dollarSource = dollarSources[dollars?.source ?? "fred"];
    const sources = [
        `환율 ${dollarSource.name}${dollars ? ` ${dollars.date} ${dollars.saved ? "저장된 관측값" : "관측값"}, 평균 ${dollars.startDate} ~ ${dollars.date}` : ""}`,
        `금값 Gold API${gold ? ` ${goldTime.format(new Date(gold.date))} 한국 시간` : ""}`,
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
            <section className={styles.ticker} aria-label="환율과 금값" aria-busy={pending} title={sources}>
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

import { dollarSources, getDollarRates, getGoldPrice } from "./marketData";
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

export function MarketDrops({ dollars, gold, pending = false }: {
    dollars?: Awaited<ReturnType<typeof getDollarRates>>;
    gold?: Awaited<ReturnType<typeof getGoldPrice>>;
    pending?: boolean;
}) {
    const dollarSource = dollarSources[dollars?.source ?? "fred"];
    const indicators = [
        { label: "원·달러 환율", value: dollars?.rate, unit: "원 / 1달러" },
        { label: "3년 평균 환율", value: dollars?.average, unit: "원 / 1달러" },
        { label: "국제 금값", value: gold?.price, unit: "달러 / 트로이온스" },
    ];

    return (
        <section className={styles.market} aria-label="환율과 금값" aria-busy={pending}>
            <dl className={styles.drops}>
                {indicators.map(({ label, value, unit }) => (
                    <div className={styles.drop} key={label}>
                        <dt>{label}</dt>
                        <dd>
                            {value === undefined
                                ? <span>{pending ? "조회 중" : "조회 불가"}</span>
                                : <><strong>{format.format(value)}</strong><span>{unit}</span></>}
                        </dd>
                    </div>
                ))}
            </dl>
            <p className={styles.sources}>
                <span>환율 <a href={dollarSource.url}>{dollarSource.name}</a>{dollars && <> · {dollars.date} {dollars.saved ? "저장된 관측값" : "관측값"}</>}</span>
                {dollars && <span>평균 기간 {dollars.startDate} ~ {dollars.date}</span>}
                <span>금값 <a href="https://gold-api.com/">Gold API</a>{gold && <> · {goldTime.format(new Date(gold.date))} 한국 시간</>}</span>
            </p>
        </section>
    );
}

export default async function HomeMarketIndicators() {
    const [dollars, gold] = await Promise.all([getDollarRates(), getGoldPrice()]);
    return <MarketDrops dollars={dollars} gold={gold} />;
}

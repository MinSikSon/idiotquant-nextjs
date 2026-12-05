const sample = {
    price: 25_000,
    currentAssets: 490_000_000_000,
    liabilities: 190_000_000_000,
    listedShares: 10_000_000,
    priceScale: { min: 20_000, max: 32_500 },
    metrics: { PBR: '0.78', PER: '8.4', ROE: '9.3%' },
    operatingProfit: [
        { year: 2023, value: 210 },
        { year: 2024, value: 290 },
        { year: 2025, value: 360 },
    ],
} as const;

export default function StockAnalysisPreview({ english }: { english: boolean }) {
    const format = new Intl.NumberFormat(english ? 'en-US' : 'ko-KR');
    const price = (value: number) => english ? `₩${format.format(value)}` : `${format.format(value)}원`;
    const estimate = (sample.currentAssets - sample.liabilities) / sample.listedShares;
    const difference = new Intl.NumberFormat(english ? 'en-US' : 'ko-KR', {
        style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'exceptZero',
    }).format(estimate / sample.price - 1);
    const { min, max } = sample.priceScale;
    const quotePosition = (sample.price - min) / (max - min) * 100;
    const estimatePosition = (estimate - min) / (max - min) * 100;
    const maxProfit = Math.max(...sample.operatingProfit.map(({ value }) => value));

    return (
        <>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                {english ? 'Stock analysis preview' : '종목 분석 미리보기'}
            </h1>
            <p className="mt-1.5 break-keep text-[var(--service-muted)]">
                {english ? 'Compare the share price with an estimated fair value and see how it was calculated.'
                    : '현재가와 적정가 추정치를 비교하고 재무 근거를 확인해 보세요.'}
            </p>
            <section aria-labelledby="analysis-preview-company" className="mt-4 rounded-lg border bg-surface-card tabular-nums sm:mt-5">
                <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-[var(--service-line)] px-3.5 py-3 sm:px-5">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                        <h2 id="analysis-preview-company" className="text-lg font-bold">{english ? 'Gaon Precision' : '가온정밀'}</h2>
                        <p className="text-sm text-[var(--service-muted)]">{english ? 'Fictional company' : '가상 종목'}</p>
                    </div>
                    <p className="text-sm text-[var(--service-muted)]">
                        {english ? 'Sample date' : '예시 기준일'} <time dateTime="2026-12-04">2026.12.04</time>
                    </p>
                </header>
                <div className="grid sm:grid-cols-[1.15fr_1fr]">
                    <div className="min-w-0 p-3.5 sm:p-5">
                        <h3 className="font-semibold">{english ? 'Share price and fair value' : '현재가와 적정가'}</h3>
                        <dl className="mt-3 flex flex-wrap gap-x-4 gap-y-2 sm:gap-x-5">
                            <div>
                                <dt className="text-sm text-[var(--service-muted)]">{english ? 'Share price' : '현재가'}</dt>
                                <dd className="text-xl font-bold sm:text-2xl">{price(sample.price)}</dd>
                            </div>
                            <div>
                                <dt className="text-sm text-[var(--service-muted)]">{english ? 'NCAV fair value estimate' : 'NCAV 기준 적정가 추정치'}</dt>
                                <dd className="flex flex-wrap items-baseline gap-x-2">
                                    <span className="text-xl font-bold sm:text-2xl">{price(estimate)}</span>
                                    <span className="text-sm font-semibold text-[var(--service-accent-ink)]">{difference}</span>
                                </dd>
                            </div>
                        </dl>
                        <div aria-hidden="true" className="mt-3">
                            <div className="relative mx-1 h-6">
                                <span className="absolute inset-x-0 top-1/2 h-0.5 bg-[var(--service-line)]" />
                                <span className="absolute top-1/2 h-0.5 bg-[var(--service-accent-ink)]"
                                    style={{ left: `${quotePosition}%`, width: `${estimatePosition - quotePosition}%` }} />
                                <span className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-[var(--service-ink)]"
                                    style={{ left: `${quotePosition}%` }} />
                                <span className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--service-accent-ink)] bg-surface-card"
                                    style={{ left: `${estimatePosition}%` }} />
                            </div>
                            <div className="flex justify-between text-sm text-[var(--service-muted)]">
                                <span>{price(min)}</span><span>{price(max)}</span>
                            </div>
                        </div>
                        <details className="mt-3 border-t border-[var(--service-line)]">
                            <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">
                                {english ? 'How fair value is calculated' : '적정가 계산 근거'}
                            </summary>
                            <p className="break-keep pb-2 text-sm leading-6 text-[var(--service-muted)]">
                                {english ? `Subtract ${price(sample.liabilities)} in total liabilities from ${price(sample.currentAssets)} in current assets, then divide by ${format.format(sample.listedShares)} listed shares.`
                                    : `유동자산 ${format.format(sample.currentAssets / 100_000_000)}억 원에서 부채총계 ${format.format(sample.liabilities / 100_000_000)}억 원을 빼고, 상장주식 ${format.format(sample.listedShares / 10_000)}만 주로 나눴습니다.`}
                            </p>
                        </details>
                    </div>
                    <div className="min-w-0 border-t border-[var(--service-line)] p-3.5 sm:border-l sm:border-t-0 sm:p-5">
                        <div className="flex flex-wrap items-baseline gap-x-2">
                            <h3 className="font-semibold">{english ? 'Key metrics' : '주요 지표'}</h3>
                            <p className="text-sm text-[var(--service-muted)]">{english ? 'FY 2025 financials' : '2025년 연간 재무 기준'}</p>
                        </div>
                        <dl className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1">
                            {Object.entries(sample.metrics).map(([name, value]) => (
                                <div key={name} className="flex items-baseline gap-1.5">
                                    <dt className="text-sm text-[var(--service-muted)]">{name}</dt>
                                    <dd className="font-semibold">{value}{name === 'ROE' || english ? '' : '배'}</dd>
                                </div>
                            ))}
                        </dl>
                        <figure className="mt-3 border-t border-[var(--service-line)] pt-2.5">
                            <figcaption className="flex flex-wrap items-baseline gap-x-2">
                                <h3 className="font-semibold">{english ? 'Operating profit' : '영업이익 추이'}</h3>
                                <span className="text-sm text-[var(--service-muted)]">{english ? 'Annual · KRW 100M' : '연간 · 억 원'}</span>
                            </figcaption>
                            <ol className="mt-1 grid grid-cols-3 gap-2.5 text-center text-sm">
                                {sample.operatingProfit.map(({ year, value }) => (
                                    <li key={year} className="group">
                                        <div className="flex min-h-16 flex-col justify-end gap-0.5 font-semibold">
                                            <span>{format.format(value)}</span>
                                            <span aria-hidden="true" className="block rounded-t-sm bg-[rgb(var(--service-elevated-rgb))] group-last:bg-brand"
                                                style={{ height: `${value / maxProfit * 42}px` }} />
                                        </div>
                                        <span className="mt-1 block text-[var(--service-muted)]">{year}{english ? '' : '년'}</span>
                                    </li>
                                ))}
                            </ol>
                        </figure>
                        <div className="mt-3 border-t border-[var(--service-line)] pt-2.5">
                            <h3 className="font-semibold">{english ? 'Risk checks' : '위험 점검'}</h3>
                            <dl className="mt-1 flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
                                <dt className="text-[var(--service-muted)]">{english ? 'Capital impairment' : '자본잠식 여부'}</dt>
                                <dd className="font-semibold">{english ? 'None detected' : '해당 없음'}</dd>
                            </dl>
                        </div>
                    </div>
                </div>
            </section>
        </>
    );
}

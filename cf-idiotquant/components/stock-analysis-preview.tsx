import { useTranslations } from 'next-intl';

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

export default function StockAnalysisPreview({ locale }: { locale: string }) {
    const t = useTranslations('common.analysisPreview');
    const english = locale === 'en';
    const format = new Intl.NumberFormat(locale);
    const price = (value: number) => t('price', { value: format.format(value) });
    const eok = (won: number) => t('eok', { value: format.format(won / 100_000_000) });
    const estimate = (sample.currentAssets - sample.liabilities) / sample.listedShares;
    const difference = new Intl.NumberFormat(locale, {
        style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'exceptZero',
    }).format(estimate / sample.price - 1);
    const { min, max } = sample.priceScale;
    const quotePosition = (sample.price - min) / (max - min) * 100;
    const estimatePosition = (estimate - min) / (max - min) * 100;
    const maxProfit = Math.max(...sample.operatingProfit.map(({ value }) => value));

    return (
        <>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                {t('title')}
            </h1>
            <p className="mt-1.5 break-keep text-[var(--service-muted)]">
                {t('intro')}
            </p>
            <section aria-labelledby="analysis-preview-company" className="mt-4 rounded-lg border bg-surface-card tabular-nums sm:mt-5">
                <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-[var(--service-line)] px-3.5 py-3 sm:px-5">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                        <h2 id="analysis-preview-company" className="text-lg font-bold">{t('company')}</h2>
                        <p className="text-sm text-[var(--service-muted)]">{t('fictional')}</p>
                    </div>
                    <p className="text-sm text-[var(--service-muted)]">
                        {t('sampleDate')} <time dateTime="2026-12-04">2026.12.04</time>
                    </p>
                </header>
                <div className="grid sm:grid-cols-[1.15fr_1fr]">
                    <div className="min-w-0 p-3.5 sm:p-5">
                        <h3 className="font-semibold">{t('priceAndFair')}</h3>
                        <dl className="mt-3 flex flex-wrap gap-x-4 gap-y-2 sm:gap-x-5">
                            <div>
                                <dt className="text-sm text-[var(--service-muted)]">{t('sharePrice')}</dt>
                                <dd className="text-xl font-bold sm:text-2xl">{price(sample.price)}</dd>
                            </div>
                            <div>
                                <dt className="text-sm text-[var(--service-muted)]">{t('fairEstimate')}</dt>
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
                                {t('howCalculated')}
                            </summary>
                            <p className="break-keep pb-2 text-sm leading-6 text-[var(--service-muted)]">
                                {t('explanation', english
                                    ? { assets: price(sample.currentAssets), liabilities: price(sample.liabilities), shares: format.format(sample.listedShares) }
                                    : { assets: eok(sample.currentAssets), liabilities: eok(sample.liabilities), shares: t('manShares', { value: format.format(sample.listedShares / 10_000) }) })}
                            </p>
                        </details>
                    </div>
                    <div className="min-w-0 border-t border-[var(--service-line)] p-3.5 sm:border-l sm:border-t-0 sm:p-5">
                        <div className="flex flex-wrap items-baseline gap-x-2">
                            <h3 className="font-semibold">{t('keyMetrics')}</h3>
                            <p className="text-sm text-[var(--service-muted)]">{t('fiscalYear')}</p>
                        </div>
                        <dl className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1">
                            {Object.entries(sample.metrics).map(([name, value]) => (
                                <div key={name} className="flex items-baseline gap-1.5">
                                    <dt className="text-sm text-[var(--service-muted)]">{name}</dt>
                                    <dd className="font-semibold">{name === 'ROE' ? value : t('times', { value })}</dd>
                                </div>
                            ))}
                        </dl>
                        <figure className="mt-3 border-t border-[var(--service-line)] pt-2.5">
                            <figcaption className="flex flex-wrap items-baseline gap-x-2">
                                <h3 className="font-semibold">{t('operatingProfit')}</h3>
                                <span className="text-sm text-[var(--service-muted)]">{t('annualUnit')}</span>
                            </figcaption>
                            <ol className="mt-1 grid grid-cols-3 gap-2.5 text-center text-sm">
                                {sample.operatingProfit.map(({ year, value }) => (
                                    <li key={year} className="group">
                                        <div className="flex min-h-16 flex-col justify-end gap-0.5 font-semibold">
                                            <span>{format.format(value)}</span>
                                            <span aria-hidden="true" className="block rounded-t-sm bg-[rgb(var(--service-elevated-rgb))] group-last:bg-brand"
                                                style={{ height: `${value / maxProfit * 42}px` }} />
                                        </div>
                                        <span className="mt-1 block text-[var(--service-muted)]">{t('year', { year })}</span>
                                    </li>
                                ))}
                            </ol>
                        </figure>
                        <div className="mt-3 border-t border-[var(--service-line)] pt-2.5">
                            <h3 className="font-semibold">{t('riskChecks')}</h3>
                            <dl className="mt-1 flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
                                <dt className="text-[var(--service-muted)]">{t('capitalImpairment')}</dt>
                                <dd className="font-semibold">{t('none')}</dd>
                            </dl>
                        </div>
                    </div>
                </div>
            </section>
        </>
    );
}

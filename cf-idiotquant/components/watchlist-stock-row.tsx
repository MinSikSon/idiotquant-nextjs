import { useLocale, useTranslations } from "next-intl";
import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import { StockLogo } from '@/components/stockLogo';
import { scanDateLabel } from '@/lib/features/stockLikes/changes';
import { signedPercent } from '@/lib/features/stockLikes/priceMap';
import { analysisHref } from '@/lib/investmentFlow';
import { krStockCode, krStockDisplayName } from '@/lib/utils/krStockNames';
import { useUsStockDirectory, usStockDisplayName } from '@/lib/utils/usStockNames';
import { valuationComparisonAxis } from '@/lib/utils/valuationSummary';

const secondary = 'text-neutral-600 dark:text-neutral-300';
const priceMark = 'size-2.5 rotate-45 bg-[var(--service-ink)]';
const targetMark = 'size-2.5 rounded-full border-[2.5px] border-[var(--service-ink)] bg-[var(--service-panel)]';

export function WatchlistPriceLegend({ scanDates = [] }: { scanDates?: string[] }) {
    const t = useTranslations("watchlist");
    return <p className={`flex flex-wrap gap-x-3 gap-y-1 text-xs ${secondary}`}>
        <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className={priceMark} />{t("priceLine")}</span>
        <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className={targetMark} />{t("targets")}</span>
        {scanDates.length > 0 && <span className="ml-auto tabular-nums">{t("scanDate", { date: scanDates.map(scanDateLabel).join(" ~ ") })}</span>}
    </p>;
}

type WatchlistStockRowProps = {
    ticker: string;
    name: string;
    isUs: boolean;
    scanDate: string | null;
    reference: { price: number | null; label: '현재가' | '스캔 기준가'; pending?: boolean } | null;
    models: { label: string; basis: string; targetPrice: number | null }[];
    emptyMessage?: string;
};

export function WatchlistStockRow({ ticker, name, isUs, scanDate, reference, models, emptyMessage }: WatchlistStockRowProps) {
    const t = useTranslations("watchlist");
    const locale = useLocale();
    const usDirectory = useUsStockDirectory(isUs);
    const code = isUs ? ticker : krStockCode(ticker) ?? krStockCode(name);
    const displayName = isUs
        ? usStockDisplayName(usDirectory?.get(ticker.toUpperCase()), name, locale)
        : krStockDisplayName(code ?? ticker, name, locale);
    const showCode = code && (isUs || locale !== "ko") && code !== displayName;
    return <Link href={analysisHref(ticker)} aria-label={t("analysis", { stock: showCode ? `${displayName} ${code}` : displayName })}
        className="block min-h-11 rounded px-1 py-1.5 hover:bg-neutral-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-ink dark:hover:bg-white/5">
        <StockValuationContent {...{ ticker, name, isUs, scanDate, reference, models, emptyMessage, displayName }}
            code={showCode ? code : undefined}
            trailing={<ArrowRight size={15} aria-hidden="true" className="shrink-0 text-brand-ink" />} />
    </Link>;
}

export function StockValuationContent({ ticker, name, isUs, scanDate, reference, models, emptyMessage, displayName, code, leading, details, trailing, singleLine = false }: WatchlistStockRowProps & {
    displayName: string;
    code?: string;
    leading?: ReactNode;
    details?: ReactNode;
    trailing?: ReactNode;
    singleLine?: boolean;
}) {
    const t = useTranslations("watchlist");
    const locale = useLocale();
    const formatPrice = (value: number) => `${isUs ? '$' : '₩'}${value.toLocaleString(locale, {
        minimumFractionDigits: isUs ? 2 : 0,
        maximumFractionDigits: isUs ? 4 : 0,
    })}`;
    const price = reference?.price ?? null;
    const axis = valuationComparisonAxis(price ?? 0, models.map(model => model.targetPrice));
    const referencePosition = price === null ? null : axis.position(price);
    const priceText = price !== null ? formatPrice(price) : reference?.pending ? t("loading") : t("unavailable");

    return <>
        <div className="flex min-h-8 items-center gap-2">
            {leading}
            <span className={`shrink-0 rounded-lg bg-white ring-1 ring-neutral-200 dark:ring-transparent ${singleLine ? "max-[359px]:hidden" : ""}`}>
                <StockLogo ticker={ticker} name={name} isUs={isUs} decorative />
            </span>
            {singleLine ? <div className="flex min-w-0 flex-1 items-center gap-1.5">
                <p className="flex h-5 min-w-0 flex-wrap items-baseline gap-x-1 overflow-hidden leading-5">
                    <span className="max-w-full truncate font-semibold" title={displayName}>{displayName}</span>
                    {code && <span className={`text-xs ${secondary}`}>{code}</span>}
                </p>
                {details}
                {reference && <p className="ml-auto shrink-0 font-semibold tabular-nums">
                    <span className="sr-only">{t(reference.label === "현재가" ? "currentPrice" : "scanPrice")} </span>{priceText}
                </p>}
            </div> : <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-2">
                <div className="min-w-0 flex-1 basis-24 [overflow-wrap:anywhere]">
                    <p className="font-semibold leading-5">{displayName}{code && <span className={`ml-1 text-xs font-normal ${secondary}`}>{code}</span>}</p>
                    {details}
                    {scanDate && <p className={`text-xs ${secondary}`}>{t("scanDate", { date: scanDateLabel(scanDate) })}</p>}
                </div>
                {reference && <div className="ml-auto min-w-0 max-w-full text-right tabular-nums [overflow-wrap:anywhere]">
                    <p className={`text-xs ${secondary}`}>{t(reference.label === "현재가" ? "currentPrice" : "scanPrice")}</p>
                    <p className="font-semibold leading-5">{priceText}</p>
                </div>}
            </div>}
            {trailing}
        </div>
        {models.length > 0 ? <dl aria-label={t("targets")} className="mt-1.5 grid grid-cols-[auto_minmax(1.25rem,1fr)_minmax(0,max-content)_auto] gap-x-2.5 text-[.9375rem] tabular-nums">
            {models.map(({ label, basis, targetPrice }) => {
                const targetPosition = targetPrice === null ? null : axis.position(targetPrice);
                const difference = axis.difference(targetPrice);
                return <div key={label} className="col-span-4 grid min-h-[1.9rem] grid-cols-subgrid items-center">
                    <dt className="font-semibold">{label} <span className={`text-[.8125rem] font-normal ${secondary}`}>{locale === "en" ? basis.replace(/배$/, "×") : locale === "ja" ? basis.replace(/배$/, "倍") : basis}</span></dt>
                    <dd aria-hidden="true" className="relative h-[1.4rem]">
                        <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-[var(--service-line)]" />
                        {referencePosition !== null && targetPosition !== null && <span className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-[rgb(var(--service-ink-rgb)/30%)]" style={{
                            left: `${Math.min(referencePosition, targetPosition)}%`,
                            width: `${Math.abs(referencePosition - targetPosition)}%`,
                        }} />}
                        {referencePosition !== null && <span className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 ${priceMark}`} style={{ left: `${referencePosition}%` }} />}
                        {targetPosition !== null && <span className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 ${targetMark}`} style={{ left: `${targetPosition}%` }} />}
                    </dd>
                    <dd className="text-right [overflow-wrap:anywhere]">{targetPrice === null ? t("cannotCalculate") : formatPrice(targetPrice)}</dd>
                    <dd className={`text-right ${difference !== null && difference > 0 ? "font-bold text-[var(--service-accent-ink)]" : ""}`}>{difference !== null && signedPercent(difference)}</dd>
                </div>;
            })}
        </dl> : emptyMessage && <p className={`mt-1 text-xs ${secondary}`}>{emptyMessage}</p>}
    </>;
}

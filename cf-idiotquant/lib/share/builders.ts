import { comparisonPrices } from '@/lib/features/compare/pricing';
import type { ComparisonStock } from '@/lib/features/compare/compareSlice';
import { calculatePriceReturns, summarizeReturns } from '@/app/(compare)/compare/priceReturns';
import { scanRoePercent } from '@/lib/utils/scanFinancials';
import { collectionFinancialFreshness, financialSourceLabel, scanCollectionDate, scanFinancialPeriods } from '@/lib/utils/financialFreshness';
import type { Locale } from '@/i18n/locales';
import { shareText, sharerLocale, type ShareT } from './text';
import type { ResultSnapshot, SnapshotTable } from './snapshot';

export const shareNumber = (value: unknown, suffix = '', prefix = '') => {
  if (value === null || value === undefined || value === '') return '—';
  const number = Number(value);
  return Number.isFinite(number) ? `${prefix}${number.toLocaleString('ko-KR', { maximumFractionDigits: 2 })}${suffix}` : '—';
};
const base = (kind: ResultSnapshot['kind'], locale: Locale, title: string, sourcePath: string): ResultSnapshot => ({
  version: 1, kind, locale, title, sourcePath, createdAt: new Date().toISOString(), summary: [], tables: [],
  notes: [shareText(locale)('noteBase1'), shareText(locale)('noteBase2')],
});
const strategyText = (locale: Locale) => shareText(locale, 'strategies');

export function screenerSnapshot(items: Record<string, any>[], sourcePath: string, date: string | null, country: 'KR' | 'US', conditions: string[], locale: Locale = sharerLocale()): ResultSnapshot {
  const t = shareText(locale);
  const times = t('unitTimes');
  const unconfirmed = t('unconfirmed');
  const snapshot = base('screener', locale, t('snapScreener'), sourcePath);
  snapshot.summary = [{ label: t('sumCount'), value: t('itemCount', { count: String(items.length) }) }, { label: t('sumMarket'), value: t(country === 'US' ? 'sumUs' : 'sumKr') }, { label: t('sumBaseDate'), value: date || t('unavailable') }];
  snapshot.tables = [{
    title: t('tblScreener'), columns: [t('colStock'), t('colPrice'), 'PER', 'PBR', 'ROE', t('colNcav'), t(country === 'US' ? 'colCapUs' : 'colCapKr'), t('colStrategy'), t('colFinDate'), t('colFinStatus'), t('colFinSource'), t('colCollected'), t('colGap')],
    rows: items.map(item => {
      const fresh = shareText(locale, 'shareFreshness');
      const freshness = collectionFinancialFreshness(scanFinancialPeriods(item, fresh), scanCollectionDate(item), new Date(snapshot.createdAt), fresh);
      return [
      `${item.name} (${item.ticker})`, shareNumber(item.last_price, '', country === 'US' ? '$' : '₩'),
      shareNumber(item.per, times), shareNumber(item.pbr, times), shareNumber(scanRoePercent(item), '%'),
      shareNumber(item.ncav_ratio, times), shareNumber(item.market_cap),
      (Array.isArray(item.strategies) ? item.strategies.map((id: string) => strategyText(locale)(`${id}.label`)).join(' · ') : '') || '—',
      freshness.periods || unconfirmed, freshness.label, financialSourceLabel(item.financial_source, fresh) || unconfirmed, freshness.collectionDate || unconfirmed, freshness.message,
      ];
    }),
  }];
  if (conditions.length) snapshot.notes.unshift(`${t('noteConditions')} ${conditions.join(' · ')}`);
  snapshot.notes.push(t('noteOrder'));
  return snapshot;
}

export function compareSnapshot(stocks: ComparisonStock[], dates: string[], locale: Locale = sharerLocale()): ResultSnapshot {
  const t = shareText(locale);
  const times = t('unitTimes');
  const shares = t('unitShares');
  const snapshot = base('compare', locale, t('snapCompare'), '/compare');
  snapshot.summary = [{ label: t('sumCompareStocks'), value: t('itemCount', { count: String(stocks.length) }) }, { label: t('sumCompareDates'), value: t('itemCount', { count: String(dates.length) }) }];
  const pricesByStock = new Map(stocks.map(stock => [stock.id, comparisonPrices(stock, dates)]));
  const returns = calculatePriceReturns(stocks.flatMap(stock => dates.map(date => ({
    id: `${stock.id}:${date}`, ticker: stock.ticker, market: stock.market,
    price: pricesByStock.get(stock.id)?.prices[date], priceDate: stock.prices[date]?.priceDate,
  }))));
  snapshot.tables = [{
    title: t('tblCompare'),
    columns: [t('colStock'), ...dates.map(date => t('colDatePrice', { date })), 'PER', 'PBR', 'EPS', 'BPS', 'ROE', t('colShares')],
    rows: stocks.map(stock => [
      `${stock.name} (${stock.ticker} · ${stock.market})`,
      ...dates.map(date => {
        const price = stock.prices[date];
        if (price?.loading) return t('priceLoading');
        if (price?.price == null) return price?.error || t('priceNone');
        const comparison = pricesByStock.get(stock.id)!;
        const change = returns.get(`${stock.id}:${date}`);
        return `${shareNumber(comparison.prices[date], '', stock.currency)} · ${price.priceDate ?? date} ${t(comparison.closing ? 'basisClose' : 'basisCap')}${change ? ` · ${change.baseline ? t('baselineDay') : shareNumber(change.percent, '%')}` : ''}`;
      }),
      shareNumber(stock.per, times), shareNumber(stock.pbr, times), shareNumber(stock.eps, '', stock.currency),
      shareNumber(stock.bps, '', stock.currency), shareNumber(stock.roe, '%'), shareNumber(stock.currentShares, shares),
    ]),
  }];
  const stats: SnapshotTable = { title: t('tblCompareStats'), columns: [t('colDate'), t('colAvg'), t('colMedian'), t('colUpTotal')], rows: [] };
  for (const date of dates) {
    const values = stocks.flatMap(stock => {
      const result = returns.get(`${stock.id}:${date}`);
      return result && stock.prices[date]?.priceDate !== result.baselineDate ? [result.percent] : [];
    });
    const summary = summarizeReturns(values);
    if (summary) stats.rows.push([date, shareNumber(summary.average, '%'), shareNumber(summary.median, '%'), `${summary.positiveCount} / ${summary.count}`]);
  }
  if (stats.rows.length) snapshot.tables.push(stats);
  snapshot.notes.push(t('noteCompare'));
  return snapshot;
}

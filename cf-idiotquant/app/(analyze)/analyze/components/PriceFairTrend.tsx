'use client';

import { useId, useMemo, useState, type KeyboardEvent } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { apiRequest } from '@/lib/features/apiRequest';
import { useClientQuery } from '@/lib/utils/clientQuery';
import { seoulDate, stockKey, valuationQuarters, type Market, type ValuationSnapshot } from '@/lib/utils/newsletterValuation';
import { priceFairTrend } from '@/lib/research/priceFairTrend';
import styles from '../analyze.module.css';

const WIDTH = 340;
const LEFT = 8;
const RIGHT = 296;
const TOP = 12;
const BOTTOM = 150;

type History = { snapshots: ValuationSnapshot[] } | { error?: string };

export function PriceFairTrend({ market, ticker, price, fair }: { market: Market; ticker: string; price: number; fair: number }) {
  const t = useTranslations('analysis.trend');
  const tc = useTranslations('analysis.conclusion');
  const locale = useLocale();
  const id = useId();
  const [through] = useState(seoulDate);
  const [selected, setSelected] = useState<number | null>(null);
  const key = stockKey({ market, ticker });
  const load = useMemo(() => async (signal: AbortSignal): Promise<History> => {
    const history = await apiRequest(`/newsletter-history?stock=${encodeURIComponent(key)}`, { signal });
    if (history.success !== true) return { error: history.error };
    return { snapshots: Array.isArray(history.data) ? history.data : [] };
  }, [key]);
  const { result, retry } = useClientQuery(load);
  const history = result?.data;
  const trend = useMemo(() => history && 'snapshots' in history
    ? priceFairTrend(valuationQuarters(history.snapshots, through), { price, fair }) : null, [history, through, price, fair]);

  if (!result) return null;
  if (!trend) return (
    <section className={styles.trend} role="alert">
      <p className={styles.conclusionEyebrow}>{t('title')}</p>
      <p className={styles.trendNote}>{(history && 'error' in history && history.error) || t('error')}</p>
      <button type="button" className="service-button-quiet min-h-11 font-semibold" onClick={retry}>{t('retry')}</button>
    </section>
  );
  if (trend.compared < 2) return null;

  const { points } = trend;
  const isUs = market === 'US';
  const money = (value: number) => isUs
    ? `$${value.toLocaleString(locale, { maximumFractionDigits: 2 })}`
    : tc('won', { value: Math.round(value).toLocaleString(locale) });
  const values = points.flatMap(point => [point.price, point.fair]).filter((value): value is number => value !== null);
  const low = Math.min(...values), high = Math.max(...values);
  const pad = (high - low) * 0.12 || high * 0.1;
  const x = (index: number) => LEFT + index * (RIGHT - LEFT) / Math.max(points.length - 1, 1);
  const y = (value: number) => TOP + (high + pad - value) / (high - low + pad * 2) * (BOTTOM - TOP);
  const compact = new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 });
  const step = 10 ** Math.floor(Math.log10((high - low + pad * 2) / 3));
  const gridStep = [1, 2, 2.5, 5, 10].map(scale => scale * step).find(size => (high + pad - (low - pad)) / size <= 4) ?? step * 10;
  const grid = Array.from({ length: 5 }, (_, index) => Math.ceil((low - pad) / gridStep) * gridStep + index * gridStep)
    .filter(value => value <= high + pad);
  // 값이 빠진 분기에서 선을 끊는다.
  const line = (pick: (index: number) => number | null) => points.map((_, index) => {
    const value = pick(index);
    if (value === null) return '';
    return `${index && pick(index - 1) !== null ? 'L' : 'M'}${x(index).toFixed(1)} ${y(value).toFixed(1)}`;
  }).join('');
  const gaps = points.slice(1).flatMap((point, offset) => {
    const before = points[offset];
    if ([before.price, before.fair, point.price, point.fair].some(value => value === null)) return [];
    const cheap = before.fair! + point.fair! > before.price! + point.price!;
    return [{ cheap, d: `M${x(offset)} ${y(before.fair!)}L${x(offset + 1)} ${y(point.fair!)}L${x(offset + 1)} ${y(point.price!)}L${x(offset)} ${y(before.price!)}Z` }];
  });
  const years = [...new Set(points.map(point => point.end.slice(0, 4)))].map(year => {
    const indices = points.flatMap((point, index) => point.end.startsWith(year) ? [index] : []);
    return { year, x: (x(indices[0]) + x(indices[indices.length - 1])) / 2 };
  });
  const last = points.length - 1;
  const active = selected ?? last;
  const point = points[active];
  const label = active === last ? t('now') : t('quarter', { year: point.end.slice(2, 4), quarter: Math.ceil(Number(point.end.slice(5, 7)) / 3) });
  const gap = point.price && point.fair ? (point.fair / point.price - 1) * 100 : null;
  const select = (index: number) => setSelected(Math.min(last, Math.max(0, index)));
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const next: Record<string, number> = { ArrowLeft: active - 1, ArrowDown: active - 1, ArrowRight: active + 1, ArrowUp: active + 1, Home: 0, End: last };
    if (next[event.key] === undefined) return;
    event.preventDefault();
    select(next[event.key]);
  };

  return (
    <section className={styles.trend} aria-labelledby={`${id}-title`}>
      <p className={styles.conclusionEyebrow}>{t('title')}</p>
      <h2 id={`${id}-title`} className={styles.trendHeadline}>
        {t.rich(trend.headline, { total: trend.compared, below: trend.below, mark: chunks => <mark>{chunks}</mark> })}
      </h2>
      <div className={styles.trendLegend}>
        <span><i className={styles.trendLegendPrice} />{t('price')}</span>
        <span><i className={styles.trendLegendFair} />{t('fair')}</span>
        {gaps.some(item => item.cheap) && <span><i className={styles.trendLegendCheap} />{t('cheap')}</span>}
        {gaps.some(item => !item.cheap) && <span><i className={styles.trendLegendDear} />{t('dear')}</span>}
      </div>
      <div className={styles.trendChart} tabIndex={0} role="slider" aria-label={t('select')} aria-valuemin={1} aria-valuemax={points.length}
        aria-valuenow={active + 1} aria-valuetext={label} onKeyDown={onKey} data-no-swipe>
        <svg viewBox={`0 0 ${WIDTH} 172`} aria-hidden="true">
          {grid.map(value => (
            <g key={value}>
              <line x1={LEFT} x2={RIGHT} y1={y(value)} y2={y(value)} className={styles.trendGrid} />
              <text x={RIGHT + 6} y={y(value) + 4} className={styles.trendTick}>{isUs ? `$${compact.format(value)}` : compact.format(value)}</text>
            </g>
          ))}
          {gaps.map((item, index) => <path key={index} d={item.d} className={item.cheap ? styles.trendCheap : styles.trendDear} />)}
          <line x1={x(active)} x2={x(active)} y1={TOP} y2={BOTTOM} className={styles.trendCursor} />
          <path d={line(index => points[index].fair)} className={styles.trendFairLine} />
          <path d={line(index => points[index].price)} className={styles.trendPriceLine} />
          {points.map((item, index) => item.fair !== null &&
            <circle key={`f${index}`} cx={x(index)} cy={y(item.fair)} r={index === active ? 4.5 : 2.6} className={styles.trendFairDot} />)}
          {points.map((item, index) => {
            if (item.price === null) return null;
            const size = index === active ? 5.5 : 3.4;
            return <rect key={`p${index}`} x={x(index) - size / 2} y={y(item.price) - size / 2} width={size} height={size}
              transform={`rotate(45 ${x(index)} ${y(item.price)})`} className={styles.trendPriceDot} />;
          })}
          <line x1={LEFT} x2={RIGHT} y1={BOTTOM} y2={BOTTOM} className={styles.trendAxis} />
          {years.map(item => <text key={item.year} x={item.x} y={BOTTOM + 18} textAnchor="middle" className={styles.trendTick}>{t('year', { year: item.year.slice(2) })}</text>)}
          {points.map((_, index) => (
            <rect key={`h${index}`} x={x(index) - (RIGHT - LEFT) / (2 * Math.max(last, 1))} y={0}
              width={(RIGHT - LEFT) / Math.max(last, 1)} height={BOTTOM} className={styles.trendHit} onClick={() => select(index)} />
          ))}
        </svg>
      </div>
      <p className={styles.trendRead} aria-live="polite">
        <b>{label}</b>
        <span>
          {t('readPrice')} <b>{point.price === null ? t('none') : money(point.price)}</b>{' · '}
          {t('readFair')} <b>{point.fair === null ? t('none') : money(point.fair)}</b>
          {gap !== null && <em>{`${gap > 0 ? '+' : gap < 0 ? '−' : ''}${Math.abs(Math.round(gap))}%`}</em>}
        </span>
      </p>
      <p className={styles.trendNote}>{t('note')}</p>
    </section>
  );
}

'use client';

import { useLocale, useTranslations } from 'next-intl';
import type { useIndustryComparison } from './useIndustryComparison';
import styles from '../analyze.module.css';

const METRICS = ['per', 'pbr', 'roe', 'cap'] as const;
type Metric = typeof METRICS[number];

type Props = {
  comparison: ReturnType<typeof useIndustryComparison>;
  market: 'KR' | 'US';
  fallback: Record<Metric, string>;
};

function useRows({ comparison, market, fallback }: Props) {
  const t = useTranslations('analysis');
  const locale = useLocale();
  const decimal = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const signed = new Intl.NumberFormat(locale, { maximumFractionDigits: 1, signDisplay: 'exceptZero' });
  const currency = new Intl.NumberFormat(locale, {
    style: 'currency', currency: market === 'KR' ? 'KRW' : 'USD', notation: 'compact', maximumFractionDigits: 1,
  });

  return METRICS.map(metric => {
    const row = comparison.data?.rows.find(item => item.metric === metric);
    const value = row?.value ?? null;
    const average = row?.average ?? null;
    const format = (number: number) => {
      if (metric === 'cap') return currency.format(number);
      if (metric === 'roe') return decimal.format(number) + '%';
      return t('multiple', { value: decimal.format(number) });
    };
    let difference = '—';
    if (value !== null && average !== null) {
      if (metric === 'roe') difference = signed.format(value - average) + '%p';
      else if (average > 0) {
        difference = metric === 'cap'
          ? t('multiple', { value: decimal.format(value / average) })
          : signed.format((value / average - 1) * 100) + '%';
      }
    }
    return {
      metric,
      label: metric === 'cap' ? t('widgetCap') : metric.toUpperCase(),
      value, average, difference,
      companyText: value === null ? comparison.data ? '—' : fallback[metric] : format(value),
      averageText: average === null ? '—' : format(average),
      count: row?.count ?? 0,
    };
  });
}

export function IndustryComparisonSummary(props: Props) {
  const t = useTranslations('analysis.industryComparison');
  const rows = useRows(props);
  return (
    <span className={styles.a1Metrics}>
      <span className={styles.a1MetricRow}><span /><span>{t('company')}</span><span>{t('average')}</span></span>
      {rows.map(row => (
        <span className={styles.a1MetricRow} key={row.metric}><span>{row.label}</span><b>{row.companyText}</b><span>{row.averageText}</span></span>
      ))}
      {props.comparison.status === 'loading' && <span className={styles.a1IndustryNote}>{t('loading')}</span>}
    </span>
  );
}

export function IndustryComparisonBars(props: Props) {
  const t = useTranslations('analysis.industryComparison');
  const rows = useRows(props);
  return (
    <div>
      <h3 className="mb-3 font-bold">{t('title')}</h3>
      {rows.map(({ metric, label, value, average, companyText, averageText }) => {
        if (value === null || average === null) return null;
        const max = Math.max(value, average);
        const chartable = max > 0 && Math.min(value, average) >= 0;
        return (
          <div key={metric}>
            <div className={styles.a1BarLabels}><b>{label} · {companyText}</b><span>{t('average')} {averageText}</span></div>
            {chartable && <div className={styles.a1BarPair} aria-hidden="true"><span style={{ width: value / max * 100 + '%' }} /><span style={{ width: average / max * 100 + '%' }} /></div>}
          </div>
        );
      })}
      {props.comparison.status !== 'ready' && props.comparison.status !== 'idle' && (
        <p role="status" className={styles.a1IndustryNote}>{t(props.comparison.status)}</p>
      )}
    </div>
  );
}

export function IndustryComparison(props: Props) {
  const t = useTranslations('analysis');
  const rows = useRows(props);
  const { data, status, retry } = props.comparison;
  return (
    <div>
      <table aria-label={t('industryComparison.title')} className={styles.a1MetricTable}>
        <thead><tr><td /><th scope="col">{t('industryComparison.company')}</th><th scope="col">{t('industryComparison.average')}</th><th scope="col">{t('industryComparison.difference')}</th></tr></thead>
        <tbody>{rows.map(row => (
          <tr key={row.metric}>
            <th scope="row">{row.label}</th><td>{row.companyText}</td>
            <td>{row.averageText}{row.count > 0 && <small>{t('industryComparison.samples', { count: row.count })}</small>}</td>
            <td>{row.difference}</td>
          </tr>
        ))}</tbody>
      </table>
      {data && <p className={styles.a1IndustryNote}>{t('industryComparison.asOf', { industry: data.industry, date: data.date })}</p>}
      {status === 'ready' && <p className={styles.a1IndustryNote}>{t('industryComparison.methodology')}</p>}
      {status === 'error' && <button type="button" className="service-button-quiet min-h-11 px-2" onClick={retry}>{t('retry')}</button>}
    </div>
  );
}

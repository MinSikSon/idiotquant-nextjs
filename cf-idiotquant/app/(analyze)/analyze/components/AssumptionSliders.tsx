'use client';

import { useId, useMemo, useState, type CSSProperties } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { assumedConclusion, defaultAssumptions, type Assumptions } from '@/lib/research/assumedValuation';
import styles from '../analyze.module.css';

const RANGES: Record<keyof Assumptions, { min: number; max: number }> = {
  ke: { min: 5, max: 12 },
  wacc: { min: 6, max: 14 },
  growth: { min: 0, max: 4 },
};
// 영구성장률 상한(4%)이 할인율 하한(6%)보다 낮아 DCF 잔존가치가 발산하지 않는다.
const STEP = 0.5;

export function AssumptionSliders({ data, isUs, price }: { data: any; isUs: boolean; price: number }) {
  const t = useTranslations('analysis.assumptions');
  const tc = useTranslations('analysis.conclusion');
  const locale = useLocale();
  const id = useId();
  const defaults = useMemo(() => defaultAssumptions(isUs), [isUs]);
  const [assumptions, setAssumptions] = useState(defaults);
  const base = useMemo(() => assumedConclusion(data, isUs, price, defaults), [data, isUs, price, defaults]);
  const mine = useMemo(() => assumedConclusion(data, isUs, price, assumptions), [data, isUs, price, assumptions]);
  if (!base.conclusion || !mine.conclusion || (base.targets.SRIM === null && base.targets.DCF === null)) return null;

  const money = (value: number) => isUs
    ? `$${value.toLocaleString(locale, { maximumFractionDigits: 2 })}`
    : tc('won', { value: Math.round(value).toLocaleString(locale) });
  const signed = (value: number, format: (value: number) => string) =>
    `${value > 0 ? '+' : value < 0 ? '−' : ''}${format(Math.abs(value))}`;
  const changed = (Object.keys(defaults) as (keyof Assumptions)[]).some(key => assumptions[key] !== defaults[key]);
  const sliders = ([
    base.targets.SRIM !== null && 'ke',
    base.targets.DCF !== null && 'wacc',
    base.targets.DCF !== null && 'growth',
  ].filter(Boolean) as (keyof Assumptions)[]);
  const position = (key: keyof Assumptions, value: number) => (value - RANGES[key].min) / (RANGES[key].max - RANGES[key].min);
  const models = (['SRIM', 'DCF'] as const)
    .filter(type => base.targets[type] !== null)
    .map(type => ({ name: type === 'SRIM' ? 'S-RIM' : 'DCF', value: mine.targets[type] }));
  const difference = mine.conclusion.median - base.conclusion.median;

  return (
    <section className={styles.assumptions} aria-labelledby={`${id}-title`}>
      <div className={styles.assumptionsHead}>
        <h2 id={`${id}-title`} className={styles.conclusionEyebrow}>{t('title')}</h2>
        <button type="button" className={`service-button ${styles.assumptionsReset}`} onClick={() => setAssumptions(defaults)} disabled={!changed}>{t('reset')}</button>
      </div>
      {sliders.map(key => {
        const value = assumptions[key];
        return (
          <div key={key} className={styles.assumption}>
            <label htmlFor={`${id}-${key}`} className={styles.assumptionLabel}>
              <span>{t(key)}</span>
              <span><b>{value.toFixed(1)}%</b><small>{t('base', { value: defaults[key].toFixed(1) })}</small></span>
            </label>
            <div className={styles.assumptionRail}
              style={{ '--fill': position(key, value), '--base': position(key, defaults[key]) } as CSSProperties}>
              <span className={styles.assumptionBase} aria-hidden="true" />
              <input id={`${id}-${key}`} type="range" min={RANGES[key].min} max={RANGES[key].max} step={STEP} value={value}
                onChange={event => setAssumptions(current => ({ ...current, [key]: Number(event.target.value) }))}
                aria-valuetext={`${value.toFixed(1)}%`} className={styles.assumptionInput} />
            </div>
          </div>
        );
      })}
      <div className={styles.assumptionsResult} aria-live="polite">
        <span className={styles.assumptionsResultLabel}>{t('result')}</span>
        <span className={styles.assumptionsResultValue}>
          {money(mine.conclusion.median)}<em>{signed(Math.round(mine.conclusion.upside), value => `${value}%`)}</em>
        </span>
        <span className={styles.assumptionsDetail}>
          {models.map((model, index) => (
            <span key={model.name}>{index > 0 && ' · '}{model.name} <b>{model.value === null ? t('notComputed') : money(model.value)}</b></span>
          ))}
          <br />
          {t.rich('detail', {
            count: mine.conclusion.above.length + mine.conclusion.below.length,
            base: money(base.conclusion.median),
            difference: signed(difference, money),
            b: chunks => <b>{chunks}</b>,
          })}
        </span>
      </div>
    </section>
  );
}

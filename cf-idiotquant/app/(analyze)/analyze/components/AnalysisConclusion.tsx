'use client';

import Image from 'next/image';
import { useId } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import type { Conclusion, ModelGap } from '@/lib/research/analysisConclusion';
import styles from '../analyze.module.css';

const MODEL_NAMES: Record<string, string> = { SRIM: 'S-RIM' };
const LEFT = 26;
const RIGHT = 314;
const AXIS_Y = 58;

// 글자가 카드 밖으로 나가지 않게 양 끝에서는 글자를 안쪽으로 붙인다.
const anchor = (x: number) => x < 80 ? 'start' : x > 260 ? 'end' : 'middle';

export function AnalysisConclusion({ conclusion, grade, met, total, isUs }: {
  conclusion: Conclusion; grade: string | null; met: number; total: number; isUs: boolean;
}) {
  const t = useTranslations('analysis.conclusion');
  const locale = useLocale();
  const id = useId().replace(/:/g, '');
  const money = (value: number) => isUs
    ? `$${value.toLocaleString(locale, { maximumFractionDigits: 2 })}`
    : t('won', { value: Math.round(value).toLocaleString(locale) });
  const percent = (value: number) => `${Math.abs(Math.round(value))}%`;
  const names = (models: ModelGap[]) => models.map(model => MODEL_NAMES[model.type] ?? model.type).join('·');
  const range = (models: ModelGap[]) => {
    const values = models.map(model => Math.abs(Math.round(model.gap)));
    const low = Math.min(...values), high = Math.max(...values);
    return low === high ? `${high}%` : `${low}~${high}%`;
  };

  // 현재가·적정가 범위를 한 가격 축에 올린다. 양 끝에 여백을 둬 표식이 테두리에 붙지 않게 한다.
  const start = Math.min(conclusion.low, conclusion.price);
  const end = Math.max(conclusion.high, conclusion.price);
  const pad = (end - start) * 0.06 || end * 0.1;
  const at = (value: number) => LEFT + (value - start + pad) / (end - start + pad * 2) * (RIGHT - LEFT);
  const priceX = at(conclusion.price), medianX = at(conclusion.median);
  const lowX = at(conclusion.low), highX = at(conclusion.high);
  const cheap = conclusion.upside >= 0;
  // 현재가에서 적정가로 휘어 가는 화살표. 둘이 너무 가까우면 그리지 않는다.
  const gap = medianX - priceX;
  const arrow = Math.abs(gap) > 30
    ? `M${priceX + Math.sign(gap) * 9} ${AXIS_Y - 10} Q${(priceX + medianX) / 2} ${AXIS_Y - 26} ${medianX - Math.sign(gap) * 16} ${AXIS_Y - 12}`
    : null;

  return (
    <section className={styles.conclusion} aria-labelledby={`${id}-title`}>
      <Image className={styles.conclusionCoyote} src="/images/onboarding/newsletter-history-coyote.webp" alt="" width={88} height={88} />
      <p className={styles.conclusionEyebrow}>{t('eyebrow')}</p>
      <div className={styles.conclusionHead}>
        {grade && (
          <svg className={styles.conclusionStamp} viewBox="-40 -36 80 72" role="img" aria-label={`${grade} ${t('grade')}`}>
            <defs>
              <filter id={`${id}-ink`}><feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="2" seed="2" result="grain" /><feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.1 1.55" result="mask" /><feComposite in="SourceGraphic" in2="mask" operator="in" /></filter>
            </defs>
            <g transform="rotate(-9)" filter={`url(#${id}-ink)`}>
              <rect x="-36" y="-32" width="72" height="64" rx="10" />
              <rect x="-30" y="-26" width="60" height="52" rx="7" strokeWidth="1.2" />
              <text y="9" className={styles.conclusionGrade}>{grade}</text>
              <text y="23" className={styles.conclusionGradeLabel}>{t('grade')}</text>
            </g>
          </svg>
        )}
        <h2 id={`${id}-title`} className={styles.conclusionHeadline}>
          {conclusion.stance
            ? t.rich(conclusion.stance, { mark: chunks => <mark>{chunks}</mark>, br: () => <br /> })
            : t('count', { total: conclusion.above.length + conclusion.below.length, above: conclusion.above.length })}
        </h2>
      </div>
      <svg className={styles.conclusionChart} viewBox="0 0 340 142" role="img"
        aria-label={t('chartLabel', { price: money(conclusion.price), median: money(conclusion.median), low: money(conclusion.low), high: money(conclusion.high) })}>
        <defs>
          <marker id={`${id}-head`} viewBox="0 0 10 10" refX="6" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0L10 5L0 10z" className={styles.conclusionArrowHead} />
          </marker>
        </defs>
        <line x1={LEFT - 14} x2={RIGHT + 14} y1={AXIS_Y} y2={AXIS_Y} className={styles.conclusionAxis} />
        <rect x={lowX} y={AXIS_Y - 7} width={Math.max(highX - lowX, 2)} height="14" rx="7" className={styles.conclusionBand} />
        {arrow && <path d={arrow} className={styles.conclusionArrow} markerEnd={`url(#${id}-head)`} />}
        <circle cx={medianX} cy={AXIS_Y} r="13" className={styles.conclusionRing} />
        <circle cx={medianX} cy={AXIS_Y} r="4" className={styles.conclusionRingDot} />
        <text x={medianX} y={AXIS_Y - 44} textAnchor={anchor(medianX)} className={styles.conclusionFairCaption}>{t('fairCaption')}</text>
        <text x={medianX} y={AXIS_Y - 23} textAnchor={anchor(medianX)} className={styles.conclusionFair}>{money(conclusion.median)}</text>
        <rect x={priceX - 6} y={AXIS_Y - 6} width="12" height="12" transform={`rotate(45 ${priceX} ${AXIS_Y})`} className={styles.conclusionDiamond} />
        <text x={priceX} y={AXIS_Y + 27} textAnchor={anchor(priceX)} className={styles.conclusionPrice}>{t('priceLabel', { price: money(conclusion.price) })}</text>
        <text x={priceX} y={AXIS_Y + 44} textAnchor={anchor(priceX)} className={styles.conclusionGap}>
          {cheap ? t('gapUp', { percent: percent(conclusion.upside) }) : t('gapDown', { percent: percent(conclusion.upside) })}
        </text>
        <path d={`M${lowX} ${AXIS_Y + 56}v6H${highX}v-6`} className={styles.conclusionBracket} />
        <text x={Math.min(Math.max((lowX + highX) / 2, 90), 250)} y={AXIS_Y + 78} textAnchor="middle" className={styles.conclusionRangeLabel}>
          {t('rangeLabel', { low: money(conclusion.low), high: money(conclusion.high) })}
        </text>
      </svg>
      <ol className={styles.conclusionReasons}>
        {conclusion.above.length > 0 && <li><span>{t.rich('above', { models: names(conclusion.above), range: range(conclusion.above), b: chunks => <b>{chunks}</b> })}</span></li>}
        {conclusion.below.length > 0 && <li><span>{t.rich('below', { models: names(conclusion.below), range: range(conclusion.below), b: chunks => <b>{chunks}</b> })}</span></li>}
        {total > 0 && <li><span>{t.rich('verdict', { met, total, b: chunks => <b>{chunks}</b> })}</span></li>}
      </ol>
    </section>
  );
}

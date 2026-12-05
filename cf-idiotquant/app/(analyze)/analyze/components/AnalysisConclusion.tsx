'use client';

import Image from 'next/image';
import { useId } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import type { Conclusion, ModelGap } from '@/lib/research/analysisConclusion';
import styles from '../analyze.module.css';

const MODEL_NAMES: Record<string, string> = { SRIM: 'S-RIM' };
const CIRCLE = { x: 228, y: 98, r: 78 };
const DIAMOND_Y = 190;

// 현재가가 적정가 가운데값보다 낮을수록 마름모가 금색 원의 왼쪽 바깥으로 물러난다.
const priceX = (conclusion: Conclusion) =>
  Math.max(36, Math.min(296, CIRCLE.x + (conclusion.price / conclusion.median - 1) * 420));

function priceLine(endX: number) {
  const steps = Math.max(4, Math.round((endX - 8) / 13));
  return Array.from({ length: steps + 1 }, (_, index) => {
    const x = 8 + (endX - 8) * index / steps;
    const rise = (steps - index) * 0.6;
    const y = index === steps ? DIAMOND_Y : DIAMOND_Y + rise + (index % 2 ? -8 : 6);
    return `${index ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join(' ');
}

export function AnalysisConclusion({ conclusion, grade, met, total, isUs }: {
  conclusion: Conclusion; grade: string | null; met: number; total: number; isUs: boolean;
}) {
  const t = useTranslations('analysis.conclusion');
  const locale = useLocale();
  const id = useId().replace(/:/g, '');
  const money = (value: number) => isUs
    ? `$${value.toLocaleString(locale, { maximumFractionDigits: 2 })}`
    : t('won', { value: Math.round(value).toLocaleString(locale) });
  const plain = (value: number) => isUs ? `$${value.toLocaleString(locale, { maximumFractionDigits: 2 })}` : Math.round(value).toLocaleString(locale);
  const percent = (value: number) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(Math.round(value))}%`;
  const names = (models: ModelGap[]) => models.map(model => MODEL_NAMES[model.type] ?? model.type).join('·');
  const range = (models: ModelGap[]) => {
    const values = models.map(model => Math.abs(Math.round(model.gap)));
    const low = Math.min(...values), high = Math.max(...values);
    return low === high ? `${high}%` : `${low}~${high}%`;
  };
  const x = priceX(conclusion);
  const rulerSpan = Math.max(conclusion.high, conclusion.price) - Math.min(conclusion.low, conclusion.price) || 1;
  const rulerStart = Math.min(conclusion.low, conclusion.price);
  const at = (value: number) => `${4 + (value - rulerStart) / rulerSpan * 92}%`;

  return (
    <section className={styles.conclusion} aria-labelledby={`${id}-title`}>
      <Image className={styles.conclusionCoyote} src="/images/onboarding/newsletter-history-coyote.webp" alt="" width={88} height={88} />
      <p className={styles.conclusionEyebrow}>{t('eyebrow')}</p>
      <svg className={styles.conclusionArt} viewBox="0 0 340 224" aria-hidden="true">
        <defs>
          <filter id={`${id}-pencil`}><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="4" /><feDisplacementMap in="SourceGraphic" scale="3" /></filter>
          <filter id={`${id}-ink`}><feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="2" seed="2" result="grain" /><feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.1 1.55" result="mask" /><feComposite in="SourceGraphic" in2="mask" operator="in" /></filter>
          <radialGradient id={`${id}-glow`}><stop offset="0" stopColor="var(--service-action)" stopOpacity=".22" /><stop offset="1" stopColor="var(--service-action)" stopOpacity="0" /></radialGradient>
        </defs>
        <circle cx={CIRCLE.x} cy={CIRCLE.y} r={CIRCLE.r + 18} fill={`url(#${id}-glow)`} />
        <g filter={`url(#${id}-pencil)`} className={styles.conclusionPencil}>
          <ellipse cx={CIRCLE.x - 1} cy={CIRCLE.y + 2} rx={CIRCLE.r + 12} ry={CIRCLE.r + 8} transform={`rotate(-6 ${CIRCLE.x} ${CIRCLE.y})`} />
          <ellipse cx={CIRCLE.x + 2} cy={CIRCLE.y - 2} rx={CIRCLE.r + 9} ry={CIRCLE.r + 12} transform={`rotate(9 ${CIRCLE.x} ${CIRCLE.y})`} />
        </g>
        <circle cx={CIRCLE.x} cy={CIRCLE.y} r={CIRCLE.r} className={styles.conclusionCircle} />
        <text x={CIRCLE.x} y={CIRCLE.y - 24} className={styles.conclusionCircleLabel}>{t('median')}</text>
        <text x={CIRCLE.x} y={CIRCLE.y + 10} className={styles.conclusionMedian}>{plain(conclusion.median)}</text>
        <text x={CIRCLE.x} y={CIRCLE.y + 32} className={styles.conclusionCircleLabel}>{t('modelCount', { count: conclusion.above.length + conclusion.below.length, isUs: String(isUs) })}</text>
        <path d={priceLine(x)} filter={`url(#${id}-pencil)`} className={styles.conclusionLine} />
        <rect x={x - 7} y={DIAMOND_Y - 7} width="14" height="14" transform={`rotate(45 ${x} ${DIAMOND_Y})`} className={styles.conclusionDiamond} />
        {/* 가격선은 금색 원 아래로 지나가고, 등락률은 현재가 옆에 붙여 원 안 글자와 겹치지 않게 한다. */}
        <text x={x} y={DIAMOND_Y + 28} className={styles.conclusionPriceLabel}
          style={{ textAnchor: x > 250 ? 'end' : x < 90 ? 'start' : 'middle' }}>
          {t('current', { price: plain(conclusion.price) })}
          <tspan dx="6" className={styles.conclusionUpside}>{percent(conclusion.upside)}</tspan>
        </text>
        {grade && (
          <g transform="translate(46 44) rotate(-9)" filter={`url(#${id}-ink)`} className={styles.conclusionStamp}>
            <rect x="-36" y="-32" width="72" height="64" rx="10" />
            <rect x="-30" y="-26" width="60" height="52" rx="7" strokeWidth="1.2" />
            <text y="9" className={styles.conclusionGrade}>{grade}</text>
            <text y="23" className={styles.conclusionGradeLabel}>{t('grade')}</text>
          </g>
        )}
      </svg>
      <h2 id={`${id}-title`} className={styles.conclusionHeadline}>
        {conclusion.stance
          ? t.rich(conclusion.stance, { mark: chunks => <mark>{chunks}</mark>, br: () => <br /> })
          : t('count', { total: conclusion.above.length + conclusion.below.length, above: conclusion.above.length })}
      </h2>
      <div className={styles.conclusionRuler}>
        <span className={styles.conclusionZone} style={{ left: at(conclusion.low), width: `calc(${at(conclusion.high)} - ${at(conclusion.low)})` }} />
        <span className={styles.conclusionPin} style={{ left: at(conclusion.price) }} />
        <span className={styles.conclusionTick} style={{ left: at(conclusion.median) }} />
      </div>
      <p className={styles.conclusionRange}>
        {t('range', { low: money(conclusion.low), median: money(conclusion.median), high: money(conclusion.high), upside: percent(conclusion.upside) })}
      </p>
      <ol className={styles.conclusionReasons}>
        {conclusion.above.length > 0 && <li><span>{t.rich('above', { models: names(conclusion.above), range: range(conclusion.above), b: chunks => <b>{chunks}</b> })}</span></li>}
        {conclusion.below.length > 0 && <li><span>{t.rich('below', { models: names(conclusion.below), range: range(conclusion.below), b: chunks => <b>{chunks}</b> })}</span></li>}
        {total > 0 && <li><span>{t.rich('verdict', { met, total, b: chunks => <b>{chunks}</b> })}</span></li>}
      </ol>
    </section>
  );
}

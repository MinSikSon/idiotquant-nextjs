'use client';

import Image from 'next/image';
import { useId, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { useLocale, useTranslations } from 'next-intl';
import type { Conclusion, ModelGap } from '@/lib/research/analysisConclusion';
import styles from '../analyze.module.css';

const MODEL_NAMES: Record<string, string> = { SRIM: 'S-RIM' };
const LEFT = 26;
const RIGHT = 314;
const AXIS_Y = 22;

// 글자가 카드 밖으로 나가지 않게 양 끝에서는 글자를 안쪽으로 붙인다.
const anchor = (x: number) => x < 80 ? 'start' : x > 260 ? 'end' : 'middle';

/** 이유 줄이 근거를 담은 장으로 이어질 때 쓴다. 적정가 이유는 적정가치 장, 저평가 기준 이유는 주요 지표 장이다. */
export interface ReasonLinks {
  chapter: (target: ReasonTarget) => number;
  active: number | null;
  select: (index: number, target: ReasonTarget) => void;
}
export type ReasonTarget = 'strategy' | 'metrics';

export function AnalysisConclusion({ conclusion, grade, met, total, isUs, links, source }: {
  conclusion: Conclusion; grade: string | null; met: number; total: number; isUs: boolean; links?: ReasonLinks; source?: ReactNode;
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
  // 현재가·적정가 이름표가 겹치지 않게, 가까우면 둘 사이 한 점을 기준으로 양쪽에 붙인다.
  const near = Math.abs(medianX - priceX) < 120;
  const split = Math.min(Math.max((priceX + medianX) / 2, 110), 230);
  const label = (x: number, left: boolean) => near
    ? { x: split + (left ? -5 : 5), anchor: left ? 'end' : 'start' }
    : { x, anchor: anchor(x) };
  const priceTag = label(priceX, priceX <= medianX), fairTag = label(medianX, medianX < priceX);

  return (
    <section data-cover className={styles.conclusion} aria-labelledby={`${id}-title`}>
      <Image className={styles.conclusionCoyote} src="/images/onboarding/newsletter-history-coyote.webp" alt="" width={88} height={88} />
      <div className={styles.windowBar}>
        <span className={styles.windowDots} aria-hidden="true"><i /><i /><i /></span>
        <p className={styles.conclusionEyebrow}>{t('eyebrow')}</p>
      </div>
      <div className={styles.conclusionBody}>
        <h2 id={`${id}-title`} className={styles.conclusionHeadline}>
          {t.rich(conclusion.stance, { mark: chunks => <mark>{chunks}</mark>, br: () => <br /> })}
        </h2>
        <p className={styles.conclusionSub}>{t('basis', { count: conclusion.above.length + conclusion.below.length })}</p>
      </div>
      <dl className={styles.conclusionTiles}>
        <div>
          <dt>{cheap ? t('toFair') : t('overFair')}</dt>
          <dd><b data-tone="accent">{`${cheap ? '+' : '−'}${percent(conclusion.upside)}`}</b><span>{t('fairLabel', { price: money(conclusion.median) })}</span></dd>
        </div>
        {grade && <div><dt>{t('grade')}</dt><dd><b className={styles.gradeBox}>{grade}</b></dd></div>}
        {total > 0 && <div><dt>{t('verdictTile')}</dt><dd><b>{met} / {total}</b><span>{t('met')}</span></dd></div>}
        <div><dt>{t('rangeTile')}</dt><dd><b data-size="small">{money(conclusion.low)}~{money(conclusion.high)}</b></dd></div>
      </dl>
      <svg className={styles.conclusionChart} viewBox="0 0 340 60" role="img"
        aria-label={t('chartLabel', { price: money(conclusion.price), median: money(conclusion.median), low: money(conclusion.low), high: money(conclusion.high) })}>
        <line x1={LEFT - 14} x2={RIGHT + 14} y1={AXIS_Y} y2={AXIS_Y} className={styles.conclusionAxis} />
        <rect x={lowX} y={AXIS_Y - 6} width={Math.max(highX - lowX, 2)} height="12" rx="6" className={styles.conclusionBand} />
        <rect x={priceX - 6} y={AXIS_Y - 6} width="12" height="12" transform={`rotate(45 ${priceX} ${AXIS_Y})`} className={styles.conclusionDiamond} />
        <circle cx={medianX} cy={AXIS_Y} r="9" className={styles.conclusionRing} />
        <text x={priceTag.x} y={AXIS_Y + 30} textAnchor={priceTag.anchor} className={styles.conclusionPrice}>{t('priceLabel', { price: money(conclusion.price) })}</text>
        <text x={fairTag.x} y={AXIS_Y + 30} textAnchor={fairTag.anchor} className={styles.conclusionFair}>{t('fairLabel', { price: money(conclusion.median) })}</text>
      </svg>
      <ol className={styles.conclusionReasons}>
        {([
          conclusion.above.length > 0 && { target: 'strategy', text: t.rich('above', { models: names(conclusion.above), range: range(conclusion.above), b: chunks => <b>{chunks}</b> }) },
          conclusion.below.length > 0 && { target: 'strategy', text: t.rich('below', { models: names(conclusion.below), range: range(conclusion.below), b: chunks => <b>{chunks}</b> }) },
          total > 0 && { target: 'metrics', text: t.rich('verdict', { met, total, b: chunks => <b>{chunks}</b> }) },
        ] satisfies ({ target: ReasonTarget; text: ReactNode } | false)[]).filter(reason => reason !== false).map(({ target, text }, index) => links ? (
          <li key={index} data-linked>
            <button type="button" className={cn("service-button-quiet", styles.reasonLink)} onClick={() => links.select(index, target)}>
              <span className={styles.reasonNode} data-wire-from={index} data-wire-to={target} data-active={links.active === index || undefined}>
                {links.chapter(target)}
              </span>
              <span>{text}</span>
            </button>
          </li>
        ) : <li key={index}><span>{text}</span></li>)}
      </ol>
      {/* 재무 출처·기준일은 결론을 가리지 않게 카드 맨 아래에 둔다. 알릴 것이 없으면 비어 숨는다. */}
      <div className={styles.coverSource}>{source}</div>
    </section>
  );
}

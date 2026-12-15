'use client';

import type { ReactNode } from 'react';
import type { Conclusion } from '@/lib/research/analysisConclusion';
import { ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import styles from '../analyze.module.css';

export type Chapter = 'strategy' | 'metrics' | 'risk' | 'financials';
/** 위젯이 여는 판. 결론(cover)은 장 번호가 없다. */
export type Pane = Chapter | 'cover';
const CHAPTERS: Chapter[] = ['strategy', 'metrics', 'risk', 'financials'];
const number = (chapter: Chapter) => CHAPTERS.indexOf(chapter) + 1;

/** 위젯에 들어가는 요약 값. 값이 아직 없으면 '—' 를 넣는다. */
export interface ChapterSummary {
  conclusion: Conclusion | null;
  price: string;
  fair: string;
  /** 현재가보다 높게 본 모형 수 / 계산된 모형 수 */
  models: string;
  range: { price: number; median: number; low: number; high: number } | null;
  met: string;
  risk: ReactNode;
  per: string;
  pbr: string;
  cap: string;
  revenue: string;
  revenueCaption: string | null;
  revenueSeries: number[];
}

function Head({ chapter, label, small }: { chapter: Chapter; label: string; small?: boolean }) {
  return (
    <span className={styles.tileHead}>
      <i className={styles.tileNode}>{number(chapter)}</i>
      <span className="truncate">{label}</span>
      {!small && <ChevronRight size={16} aria-hidden="true" className={styles.tileMore} />}
    </span>
  );
}

// 현재가(마름모)와 적정가(동그라미)를 모형 범위 띠 위에 올린다. 결론 카드 막대의 축소판이다.
function RangeBar({ range }: { range: NonNullable<ChapterSummary['range']> }) {
  const t = useTranslations('analysis.conclusion');
  const start = Math.min(range.low, range.price), end = Math.max(range.high, range.price);
  const pad = (end - start) * 0.08 || end * 0.1;
  const at = (value: number) => `${(value - start + pad) / (end - start + pad * 2) * 100}%`;
  return (
    <span className={styles.tileRange}>
      <span className={styles.tileTrack} aria-hidden="true">
        <i className={styles.tileBand} style={{ left: at(range.low), width: `calc(${at(range.high)} - ${at(range.low)})` }} />
        <i className={styles.tileRing} style={{ left: at(range.median) }} />
        <i className={styles.tileDiamond} style={{ left: at(range.price) }} />
      </span>
      <span className={styles.tileSub}>○ {t('fairMark')} ◆ {t('priceMark')}</span>
    </span>
  );
}

function Sparkline({ series }: { series: number[] }) {
  if (series.length < 2) return null;
  const low = Math.min(...series), high = Math.max(...series);
  const y = (value: number) => 36 - (high === low ? 0.5 : (value - low) / (high - low)) * 32;
  const points = series.map((value, index) => `${index / (series.length - 1) * 156 + 2},${y(value)}`).join(' ');
  return (
    <svg className={styles.tileSpark} viewBox="0 0 160 40" preserveAspectRatio="none" aria-hidden="true">
      <polyline points={points} />
    </svg>
  );
}

/**
 * 작은 화면의 근거 위젯. 정사각형 칸 4열에 4x2·2x2·1x1 을 섞는다.
 * 위젯은 답이 되는 숫자 하나와 한 줄만 보이고, 누르면 그 장 전체를 연다.
 */
export function ChapterWidgets({ summary, onOpen }: { summary: ChapterSummary; onOpen: (pane: Pane, from: HTMLElement) => void }) {
  const t = useTranslations('analysis');
  const tc = useTranslations('analysis.conclusion');
  const open = (pane: Pane) => (event: { currentTarget: HTMLElement }) => onOpen(pane, event.currentTarget);
  const conclusion = summary.conclusion;
  const cheap = (conclusion?.upside ?? 0) >= 0;
  const small = (chapter: Chapter, label: string, value: ReactNode) => (
    <button type="button" className={styles.tile} data-size="small" onClick={open(chapter)}>
      <Head chapter={chapter} label={label} small />
      <b className={styles.tileValue}>{value}</b>
    </button>
  );
  return (
    <section aria-labelledby="chapter-widgets-title">
      <div id="chapter-widgets" className={styles.widgetsHead}>
        <h2 id="chapter-widgets-title">{t('widgetsTitle')}</h2>
        <span>{t('widgetsHint')}</span>
      </div>
      <div className={styles.widgetsFrame}>
        <div className={styles.widgets}>
          {conclusion && (
            <button type="button" data-cover-tile className={styles.tile} data-size="wide" onClick={open('cover')}>
              <span className={styles.tileHead}>
                <span className="truncate">{tc('eyebrow')}</span>
                <ChevronRight size={16} aria-hidden="true" className={styles.tileMore} />
              </span>
              <span className={styles.tileHeadline}>{tc.rich(conclusion.stance, { mark: chunks => chunks, br: () => ' ' })}</span>
              <span className={styles.tileFoot}>
                <span>
                  <b className={cn(styles.tileValue, styles.tileUpside)}>{`${cheap ? '+' : '−'}${Math.abs(Math.round(conclusion.upside))}%`}</b>
                  <span className={styles.tileSub}>{cheap ? tc('toFair') : tc('overFair')}</span>
                </span>
                <span className={styles.tilePair}>
                  {tc('priceLabel', { price: summary.price })}
                  <span>→ {tc('fairLabel', { price: summary.fair })}</span>
                </span>
              </span>
            </button>
          )}
          <button type="button" className={styles.tile} data-size="big" onClick={open('strategy')}>
            <Head chapter="strategy" label={t('strategy')} />
            <span className={styles.tileFoot} data-stack>
              <span>
                <b className={styles.tileValue}>{summary.models}</b>
                <span className={styles.tileSub}>{t('widgetModelsAbove')}</span>
              </span>
              {summary.range && <RangeBar range={summary.range} />}
            </span>
          </button>
          <button type="button" className={styles.tile} data-size="big" onClick={open('metrics')}>
            <Head chapter="metrics" label={t('metrics')} />
            <span className={styles.tileFoot}>
              <span>
                <b className={styles.tileValue}>{summary.met}</b>
                <span className={styles.tileSub}>{t('widgetMet')}</span>
              </span>
            </span>
          </button>
          {small('risk', t('riskShort'), summary.risk)}
          {small('metrics', 'PER', summary.per)}
          {small('metrics', 'PBR', summary.pbr)}
          {small('metrics', t('widgetCap'), summary.cap)}
          <button type="button" className={styles.tile} data-size="wide" onClick={open('financials')}>
            <Head chapter="financials" label={t('financials')} />
            <span className={styles.tileFoot}>
              <span>
                <b className={styles.tileValue}>{summary.revenue}</b>
                {summary.revenueCaption && <span className={styles.tileSub}>{summary.revenueCaption}</span>}
              </span>
              <Sparkline series={summary.revenueSeries} />
            </span>
          </button>
        </div>
      </div>
    </section>
  );
}

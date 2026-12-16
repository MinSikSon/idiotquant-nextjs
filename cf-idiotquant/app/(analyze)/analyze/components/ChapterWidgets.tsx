'use client';

import type { ReactNode } from 'react';
import type { Conclusion } from '@/lib/research/analysisConclusion';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import styles from '../analyze.module.css';

export type Chapter = 'strategy' | 'metrics' | 'risk' | 'financials';
/** 위젯이 여는 판. 결론(cover)과 내 빌드(build)는 장 번호가 없다. */
export type Pane = Chapter | 'cover' | 'build';
export const CHAPTERS = ['strategy', 'metrics', 'risk', 'financials'] as const;
const number = (chapter: Chapter) => CHAPTERS.indexOf(chapter) + 1;

/** 위젯에 들어가는 요약 값. 값이 아직 없으면 '—' 를 넣는다. */
export interface ChapterSummary {
  conclusion: Conclusion | null;
  price: string;
  fair: string;
  /** 현재가보다 높게 본 모형 수 / 계산된 모형 수 */
  models: string;
  range: { price: number; median: number; low: number; high: number } | null;
  /** 내 빌드와 비교 위젯의 본문. 로그인 전이면 buildHref(로그인)로 보낸다. */
  build: ReactNode;
  buildHref: string | null;
  risk: ReactNode;
  metrics: ReactNode;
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

export function Sparkline({ series }: { series: number[] }) {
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

export function ChapterWidgets({ summary, onOpen }: { summary: ChapterSummary; onOpen: (pane: Pane, from: HTMLElement) => void }) {
  const t = useTranslations('analysis');
  const tc = useTranslations('analysis.conclusion');
  const open = (pane: Pane) => (event: { currentTarget: HTMLElement }) => onOpen(pane, event.currentTarget);
  const conclusion = summary.conclusion;
  const cheap = (conclusion?.upside ?? 0) >= 0;
  const buildTile = <>
    <span className={styles.tileHead}>
      <span className="truncate">{t('buildGap.title')}</span>
      <ChevronRight size={16} aria-hidden="true" className={styles.tileMore} />
    </span>
    {summary.build}
  </>;
  return (
    <div className={styles.widgetsFrame}>
      <div className={styles.widgets}>
        {conclusion && (
          <button type="button" data-cover-tile className={styles.tile} data-pane="cover" onClick={open('cover')}>
            <span className={styles.tileHead}>
              <span>{tc('eyebrow')}</span>
              <ChevronRight size={16} aria-hidden="true" className={styles.tileMore} />
            </span>
            <span className={styles.tileFoot}>
              <span>
                <span className={styles.tileSub}>
                  <span className="truncate">{cheap ? tc('toFair') : tc('overFair')}</span>
                </span>
                <b className={cn(styles.tileValue, styles.tileUpside)}>{`${cheap ? '+' : '−'}${Math.abs(Math.round(conclusion.upside))}%`}</b>
              </span>
              <span className={styles.tilePair}>
                {tc('priceLabel', { price: summary.price })}
                <span>→ {tc('fairLabel', { price: summary.fair })}</span>
              </span>
            </span>
            {summary.range && <RangeBar range={summary.range} />}
          </button>
        )}
        {summary.buildHref ? (
          <Link href={summary.buildHref} className={cn(styles.tile, 'service-button')} data-pane="build">{buildTile}</Link>
        ) : (
          <button type="button" className={styles.tile} data-pane="build" onClick={open('build')}>{buildTile}</button>
        )}
        <button type="button" className={styles.tile} data-pane="strategy" onClick={open('strategy')}>
          <Head chapter="strategy" label={t('strategy')} />
          <span className={styles.tileFoot} data-stack>
            <span>
              <b className={styles.tileValue}>{summary.models}</b>
              <span className={styles.tileSub}>{t('widgetModelsAbove')}</span>
            </span>
            {conclusion && <span className={styles.tileSteps} aria-hidden="true">
              {conclusion.above.map(model => <i key={model.type} data-pass="true" />)}
              {conclusion.below.map(model => <i key={model.type} />)}
            </span>}
            {summary.range && <RangeBar range={summary.range} />}
          </span>
        </button>
        <button type="button" className={styles.tile} data-pane="metrics" onClick={open('metrics')}>
          <Head chapter="metrics" label={t('metrics')} />
          {summary.metrics}
        </button>
        <button type="button" className={styles.tile} data-pane="risk" onClick={open('risk')}>
          <Head chapter="risk" label={t('risk')} />
          {summary.risk}
        </button>
        <button type="button" className={styles.tile} data-pane="financials" onClick={open('financials')}>
          <Head chapter="financials" label={t('financials')} />
          <span className={styles.tileFoot}>
            <span>
              <b className={styles.tileValue}>{summary.revenue}</b>
            </span>
            <span className={styles.tileTrend}>
              <Sparkline series={summary.revenueSeries} />
              {summary.revenueCaption && <span className={styles.tileSub}>{summary.revenueCaption}</span>}
            </span>
          </span>
        </button>
      </div>
    </div>
  );
}

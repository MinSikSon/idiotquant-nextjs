'use client';

import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import styles from '../analyze.module.css';

export type Chapter = 'strategy' | 'metrics' | 'risk' | 'financials';
const CHAPTERS: Chapter[] = ['strategy', 'metrics', 'risk', 'financials'];
const number = (chapter: Chapter) => CHAPTERS.indexOf(chapter) + 1;

/** 위젯과 장 띠가 함께 쓰는 요약 값. 값이 아직 없으면 '—' 를 넣는다. */
export interface ChapterSummary {
  fair: string;
  /** 1x1 크기의 장 띠에 들어가는 적정가. 단위 글자를 뺀다. */
  fairShort: string;
  /** 적정가가 현재가보다 몇 % 높거나 낮은지. 결론 카드의 주황 숫자와 달리 검정으로 쓴다. */
  fairGap: string | null;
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
export function ChapterWidgets({ summary, onOpen }: { summary: ChapterSummary; onOpen: (chapter: Chapter) => void }) {
  const t = useTranslations('analysis');
  const small = (chapter: Chapter, label: string, value: ReactNode) => (
    <button type="button" className={styles.tile} data-size="small" onClick={() => onOpen(chapter)}>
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
          <button type="button" className={styles.tile} data-size="wide" onClick={() => onOpen('strategy')}>
            <Head chapter="strategy" label={t('strategy')} />
            <span className={styles.tileFoot}>
              <span>
                <b className={styles.tileValue}>{summary.fair}</b>
                {summary.fairGap && <span className={styles.tileSub}>{summary.fairGap}</span>}
              </span>
              {summary.range && <RangeBar range={summary.range} />}
            </span>
          </button>
          <button type="button" className={styles.tile} data-size="big" onClick={() => onOpen('metrics')}>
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
          <button type="button" className={styles.tile} data-size="wide" onClick={() => onOpen('financials')}>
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

/** 장을 연 동안 위젯 대신 쓰는 띠. 1x1 위젯과 같은 정사각형 네 개이고, 연 장을 검정으로 채운다. */
export function ChapterStrip({ summary, open, onOpen }: { summary: ChapterSummary; open: Chapter; onOpen: (chapter: Chapter) => void }) {
  const t = useTranslations('analysis');
  const values: Record<Chapter, ReactNode> = { strategy: summary.fairShort, metrics: summary.met, risk: summary.risk, financials: summary.revenue };
  return (
    <nav aria-label={t('chapters')} className={styles.chapterStrip}>
      {CHAPTERS.map(chapter => (
        <button key={chapter} type="button" className={styles.tile} data-size="small" aria-current={open === chapter || undefined}
          onClick={() => onOpen(chapter)}>
          <Head chapter={chapter} label={t(`${chapter}Short`)} small />
          <b className={styles.tileValue}>{values[chapter]}</b>
        </button>
      ))}
    </nav>
  );
}

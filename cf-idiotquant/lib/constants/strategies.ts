import { createTranslator } from 'next-intl';
import ko from '../../messages/ko.json' with { type: 'json' };
import { safeNum } from '@/lib/utils/numbers';
import { profitableScanStock, scanRoePercent } from '@/lib/utils/scanFinancials';

// 한국어 원문은 사전(strategies.<id>.*)에서 꺼낸다. 화면의 언어별 문구는 useStrategyText 가 같은 사전에서 읽는다.
const koStrategy = createTranslator({ locale: 'ko', messages: ko, namespace: 'strategies' });
const koCommon = createTranslator({ locale: 'ko', messages: ko, namespace: 'common.mktcapPresets' });
type StrategyId = keyof typeof ko.strategies;
const text = (id: StrategyId, field: 'label' | 'formula' | 'hint' | 'plain') => koStrategy(`${id}.${field}` as 'ncav.label');

export const STRATEGY_LABEL: Record<string, string> = {
    ncav: text('ncav', 'label'), low_pbr: text('low_pbr', 'label'), low_per: text('low_per', 'label'), s_rim: text('s_rim', 'label'),
    graham_number: text('graham_number', 'label'), magic_formula: text('magic_formula', 'label'), quality_value: text('quality_value', 'label'),
    near_ncav: text('near_ncav', 'label'), balanced_value: text('balanced_value', 'label'),
};

export const STRATEGY_BADGE: Record<string, string> = {
    ncav:           'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400',
    low_pbr:        'bg-sky-100 text-sky-700 dark:bg-sky-950/50 dark:text-sky-400',
    low_per:        'bg-orange-100 text-orange-700 dark:bg-orange-950/50 dark:text-orange-400',
    s_rim:          'bg-violet-100 text-violet-700 dark:bg-violet-950/50 dark:text-violet-400',
    graham_number:  'bg-teal-100 text-teal-700 dark:bg-teal-950/50 dark:text-teal-400',
    magic_formula:  'bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-400',
    quality_value:  'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400',
    near_ncav:      'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-400',
    balanced_value: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-950/50 dark:text-cyan-400',
};

// 활성 전략 칩 = 전략별 단색. 요약 그래프의 막대 색도 여기서 가져온다(새 색 도입 없이).
export const STRATEGY_ACTIVE_CLS: Record<string, string> = {
    all:            "bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 border-neutral-900 dark:border-white shadow-sm",
    ncav:           "bg-emerald-600 border-emerald-600 text-white shadow-sm",
    low_pbr:        "bg-sky-600 border-sky-600 text-white shadow-sm",
    low_per:        "bg-orange-500 border-orange-500 text-white shadow-sm",
    s_rim:          "bg-violet-600 border-violet-600 text-white shadow-sm",
    graham_number:  "bg-teal-600 border-teal-600 text-white shadow-sm",
    magic_formula:  "bg-rose-600 border-rose-600 text-white shadow-sm",
    quality_value:  "bg-amber-500 border-amber-500 text-white shadow-sm",
    near_ncav:      "bg-indigo-600 border-indigo-600 text-white shadow-sm",
    balanced_value: "bg-cyan-600 border-cyan-600 text-white shadow-sm",
};

// 위 Tailwind 클래스와 같은 색을 hex로 — canvas(SectorSprite)는 클래스를 못 읽는다
export const STRATEGY_HEX: Record<string, string> = {
    ncav: '#059669', low_pbr: '#0284c7', low_per: '#f97316', s_rim: '#7c3aed',
    graham_number: '#0d9488', magic_formula: '#e11d48', quality_value: '#f59e0b',
    near_ncav: '#4f46e5', balanced_value: '#0891b2',
};

export const MKTCAP_PRESETS: { label: string; value: number }[] = [
    { label: koCommon('all'), value: 0 },
    { label: koCommon('m500'), value: 500 },
    { label: koCommon('m1000'), value: 1_000 },
    { label: koCommon('m5000'), value: 5_000 },
];

export interface StrategyPreset {
    id: string;
    label: string;
    hint: string;
    plain: string;
    formula: string;   // 판정 기준 수식만 — 전략 기준 배너에서 굵게 단독 표기
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    clientFilter?: (item: Record<string, any>) => boolean;
}

export const STRATEGY_PRESETS_CLIENT: StrategyPreset[] = [
    { id: 'ncav', label: text('ncav', 'label'), formula: text('ncav', 'formula'), plain: text('ncav', 'plain'), hint: text('ncav', 'hint'), clientFilter: i => safeNum(i.ncav_ratio) >= 1.0 },
    { id: 'low_pbr', label: text('low_pbr', 'label'), formula: text('low_pbr', 'formula'), plain: text('low_pbr', 'plain'), hint: text('low_pbr', 'hint'), clientFilter: i => safeNum(i.pbr) > 0 && safeNum(i.pbr) < 0.5 },
    { id: 'low_per', label: text('low_per', 'label'), formula: text('low_per', 'formula'), plain: text('low_per', 'plain'), hint: text('low_per', 'hint'), clientFilter: i => profitableScanStock(i) && safeNum(i.per) > 0 && safeNum(i.per) < 10 },
    { id: 's_rim', label: text('s_rim', 'label'), formula: text('s_rim', 'formula'), plain: text('s_rim', 'plain'), hint: text('s_rim', 'hint'), clientFilter: i => scanRoePercent(i) > 8 && safeNum(i.pbr) > 0 && safeNum(i.pbr) < 1.0 },
    { id: 'graham_number', label: text('graham_number', 'label'), formula: text('graham_number', 'formula'), plain: text('graham_number', 'plain'), hint: text('graham_number', 'hint'), clientFilter: i => profitableScanStock(i) && safeNum(i.bps) > 0 && safeNum(i.per) > 0 && safeNum(i.pbr) > 0 && safeNum(i.per) * safeNum(i.pbr) < 22.5 },
    { id: 'magic_formula', label: text('magic_formula', 'label'), formula: text('magic_formula', 'formula'), plain: text('magic_formula', 'plain'), hint: text('magic_formula', 'hint'), clientFilter: i => profitableScanStock(i) && safeNum(i.per) > 0 && safeNum(i.per) < 15 && scanRoePercent(i) > 10 },
    { id: 'quality_value', label: text('quality_value', 'label'), formula: text('quality_value', 'formula'), plain: text('quality_value', 'plain'), hint: text('quality_value', 'hint'), clientFilter: i => profitableScanStock(i) && scanRoePercent(i) > 15 && safeNum(i.pbr) > 0 && safeNum(i.pbr) < 2.0 },
    { id: 'near_ncav', label: text('near_ncav', 'label'), formula: text('near_ncav', 'formula'), plain: text('near_ncav', 'plain'), hint: text('near_ncav', 'hint'), clientFilter: i => safeNum(i.ncav_ratio) >= 0.7 && safeNum(i.ncav_ratio) < 1.0 },
    { id: 'balanced_value', label: text('balanced_value', 'label'), formula: text('balanced_value', 'formula'), plain: text('balanced_value', 'plain'), hint: text('balanced_value', 'hint'), clientFilter: i => profitableScanStock(i) && safeNum(i.per) > 5 && safeNum(i.per) < 15 && safeNum(i.pbr) > 0 && safeNum(i.pbr) < 1.5 },
];

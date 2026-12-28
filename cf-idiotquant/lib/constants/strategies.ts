import { createTranslator } from 'next-intl';
import ko from '../../messages/ko.json' with { type: 'json' };
import { safeNum } from '@/lib/utils/numbers';
import { profitableScanStock, scanRoePercent } from '@/lib/utils/scanFinancials';

const koStrategy = createTranslator({ locale: 'ko', messages: { strategies: ko.strategies }, namespace: 'strategies' });
type StrategyId = keyof typeof ko.strategies;
const text = (id: StrategyId, field: 'label' | 'formula' | 'hint' | 'plain') => koStrategy(`${id}.${field}` as 'ncav.label');

export const STRATEGY_LABEL: Record<string, string> = {
    ncav: text('ncav', 'label'), low_pbr: text('low_pbr', 'label'), low_per: text('low_per', 'label'), s_rim: text('s_rim', 'label'),
    graham_number: text('graham_number', 'label'), magic_formula: text('magic_formula', 'label'), quality_value: text('quality_value', 'label'),
    near_ncav: text('near_ncav', 'label'), balanced_value: text('balanced_value', 'label'),
};

export const STRATEGY_HEX: Record<string, string> = {
    ncav: '#059669', low_pbr: '#0284c7', low_per: '#f97316', s_rim: '#7c3aed',
    graham_number: '#0d9488', magic_formula: '#e11d48', quality_value: '#f59e0b',
    near_ncav: '#4f46e5', balanced_value: '#0891b2',
};

export interface StrategyPreset {
    id: string;
    label: string;
    hint: string;
    plain: string;
    formula: string;
    clientFilter?: (item: Record<string, any>) => boolean;
}

type StrategyCheck = (row: Record<string, unknown>) => boolean;

const perBelow = (limit: number): StrategyCheck => row => safeNum(row.per) > 0 && safeNum(row.per) < limit;
const pbrBelow = (limit: number): StrategyCheck => row => safeNum(row.pbr) > 0 && safeNum(row.pbr) < limit;
const roeAbove = (limit: number): StrategyCheck => row => scanRoePercent(row) > limit;

export const grahamValuation: StrategyCheck = row =>
    safeNum(row.bps) > 0 && safeNum(row.per) > 0 && safeNum(row.pbr) > 0 && safeNum(row.per) * safeNum(row.pbr) < 22.5;

export const STRATEGY_SKILL_CHECKS = {
    ncav: { ncav: row => safeNum(row.ncav_ratio) >= 1 },
    low_pbr: { pbr: pbrBelow(0.5) },
    low_per: { profit: profitableScanStock, per: perBelow(10) },
    s_rim: { roe: roeAbove(8), pbr: pbrBelow(1) },
    graham_number: { profit: profitableScanStock, graham: grahamValuation },
    magic_formula: { profit: profitableScanStock, per: perBelow(15), roe: roeAbove(10) },
    quality_value: { profit: profitableScanStock, roe: roeAbove(15), pbr: pbrBelow(2) },
    near_ncav: { ncav: row => safeNum(row.ncav_ratio) >= 0.7 && safeNum(row.ncav_ratio) < 1 },
    balanced_value: { profit: profitableScanStock, per: row => safeNum(row.per) > 5 && safeNum(row.per) < 15, pbr: pbrBelow(1.5) },
} satisfies Record<string, Partial<Record<'pbr' | 'per' | 'ncav' | 'roe' | 'profit' | 'graham', StrategyCheck>>>;

const strategyCheck = (id: keyof typeof STRATEGY_SKILL_CHECKS): StrategyCheck => {
    const checks: StrategyCheck[] = Object.values(STRATEGY_SKILL_CHECKS[id]);
    return row => checks.every(check => check(row));
};

export const STRATEGY_PRESETS_CLIENT: StrategyPreset[] = [
    { id: 'ncav', label: text('ncav', 'label'), formula: text('ncav', 'formula'), plain: text('ncav', 'plain'), hint: text('ncav', 'hint'), clientFilter: strategyCheck('ncav') },
    { id: 'low_pbr', label: text('low_pbr', 'label'), formula: text('low_pbr', 'formula'), plain: text('low_pbr', 'plain'), hint: text('low_pbr', 'hint'), clientFilter: strategyCheck('low_pbr') },
    { id: 'low_per', label: text('low_per', 'label'), formula: text('low_per', 'formula'), plain: text('low_per', 'plain'), hint: text('low_per', 'hint'), clientFilter: strategyCheck('low_per') },
    { id: 's_rim', label: text('s_rim', 'label'), formula: text('s_rim', 'formula'), plain: text('s_rim', 'plain'), hint: text('s_rim', 'hint'), clientFilter: strategyCheck('s_rim') },
    { id: 'graham_number', label: text('graham_number', 'label'), formula: text('graham_number', 'formula'), plain: text('graham_number', 'plain'), hint: text('graham_number', 'hint'), clientFilter: strategyCheck('graham_number') },
    { id: 'magic_formula', label: text('magic_formula', 'label'), formula: text('magic_formula', 'formula'), plain: text('magic_formula', 'plain'), hint: text('magic_formula', 'hint'), clientFilter: strategyCheck('magic_formula') },
    { id: 'quality_value', label: text('quality_value', 'label'), formula: text('quality_value', 'formula'), plain: text('quality_value', 'plain'), hint: text('quality_value', 'hint'), clientFilter: strategyCheck('quality_value') },
    { id: 'near_ncav', label: text('near_ncav', 'label'), formula: text('near_ncav', 'formula'), plain: text('near_ncav', 'plain'), hint: text('near_ncav', 'hint'), clientFilter: strategyCheck('near_ncav') },
    { id: 'balanced_value', label: text('balanced_value', 'label'), formula: text('balanced_value', 'formula'), plain: text('balanced_value', 'plain'), hint: text('balanced_value', 'hint'), clientFilter: strategyCheck('balanced_value') },
];

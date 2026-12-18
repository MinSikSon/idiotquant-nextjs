'use client';

import { useMemo } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { GapCheck } from '@/lib/research/buildGap';
import type { ConditionId } from '@/app/(screener)/screener/build';
import { buildWords } from '@/app/(screener)/screener/buildWords';
import { useDiscoveryText } from '@/app/(screener)/screener/components/DiscoveryEditor';
import { discoverySkillsFor, type DiscoveryStrategy } from '@/app/(screener)/screener/discovery';
import { apiRequest } from '@/lib/features/apiRequest';
import { useClientQuery } from '@/lib/utils/clientQuery';
import { historyQuarterEnds, quarterNumber, scanPath, seoulDate, valuationDate, type Market } from '@/lib/utils/newsletterValuation';
import { scanMarketCap, scanRoePercent, scanTradingAmount } from '@/lib/utils/scanFinancials';
import { w52Position } from '@/lib/utils/stockRisk';
import type { Loaded } from './BuildGap';
import styles from './MetricComparison.module.css';

const METRICS = {
    pbr: 'maxPbr',
    per: 'maxPer',
    ncav: 'minNcav',
    roe: 'minRoe',
    graham: null,
    mktcap: 'minMarketCap',
    liquid: 'minTrAmt',
    w52: 'maxW52Pos',
} as const;
type Metric = keyof typeof METRICS;
const PRIMARY_METRICS: readonly Metric[] = ['pbr', 'per', 'ncav', 'roe'];
type Bound = readonly [operator: '<' | '>' | '≤' | '≥', value: number];
const PRESET_BOUNDS: Partial<Record<DiscoveryStrategy, Partial<Record<Metric, (level: number) => Bound[] | undefined>>>> = {
    low_pbr: { pbr: () => [['<', 0.5]] },
    low_per: { per: level => level <= 2 ? [['<', 10]] : undefined },
    near_ncav: { ncav: () => [['≥', 0.7], ['<', 1]] },
    s_rim: { pbr: level => level === 1 ? [['<', 1]] : undefined, roe: level => level === 1 ? [['>', 8]] : undefined },
    magic_formula: { per: level => level === 1 ? [['<', 15]] : undefined, roe: level => level <= 2 ? [['>', 10]] : undefined },
    quality_value: { pbr: level => level === 1 ? [['<', 2]] : undefined, roe: () => [['>', 15]] },
    balanced_value: {
        pbr: level => level === 1 ? [['<', 1.5]] : undefined,
        per: level => [['>', 5], level === 1 ? ['<', 15] : ['≤', 10]],
    },
};

function presetBounds(check: GapCheck, strategy: DiscoveryStrategy | null) {
    if (!isTrendMetric(check.skill)) return undefined;
    return check.skill === 'graham' ? [['<', 22.5] as const]
        : strategy ? PRESET_BOUNDS[strategy]?.[check.skill]?.(check.level) : undefined;
}

export function presetCriterion(check: GapCheck, strategy: DiscoveryStrategy | null, locale: string) {
    return presetBounds(check, strategy)?.map(([operator, value]) => {
        const unit = check.skill === 'roe' ? '%' : '';
        return `${operator} ${value.toLocaleString(locale)}${unit}`;
    }).join(' · ');
}

export function isTrendMetric(id: ConditionId): id is Metric {
    return Object.hasOwn(METRICS, id);
}

export function initialTrendMetric(loaded: Loaded | null | undefined) {
    if (loaded?.state === 'gap') {
        const checks = loaded.gap.checks.filter(check => !check.off && isTrendMetric(check.skill));
        const skill = (checks.find(check => !check.pass) ?? checks[0])?.skill;
        if (skill && isTrendMetric(skill)) return skill;
    }
    return 'pbr';
}

function historyValue(row: Record<string, unknown>, country: Market, metric: Metric) {
    const read = (value: unknown) => {
        if (typeof value !== 'number' && typeof value !== 'string') return null;
        if (typeof value === 'string' && !value.trim()) return null;
        const number = Number(value);
        return Number.isFinite(number) ? number : null;
    };
    const positive = (value: unknown) => {
        const number = read(value);
        return number !== null && number > 0 ? number : null;
    };
    switch (metric) {
        case 'pbr': return positive(row.pbr);
        case 'per': return positive(row.per);
        case 'ncav': return read(row.ncav_ratio);
        case 'roe': {
            const hasRoe = (read(row.eps) !== null && positive(row.bps) !== null) || (country === 'US' && read(row.roe) !== null);
            return hasRoe ? scanRoePercent({ ...row, country }) : null;
        }
        case 'graham': {
            const per = positive(row.per), pbr = positive(row.pbr);
            return per != null && pbr != null ? per * pbr : null;
        }
        case 'mktcap': return scanMarketCap(row, country) || null;
        case 'liquid': return scanTradingAmount(row, country);
        case 'w52': return w52Position(row);
    }
}

function quarterlyScans(payload: unknown, market: Market, ticker: string) {
    const byQuarter = new Map<string, { date: string; row: Record<string, unknown> }>();
    if (!Array.isArray(payload)) return byQuarter;
    const through = seoulDate();
    for (const row of payload) {
        if (!row || row.ticker !== ticker || (row.country && row.country !== market)) continue;
        const date = valuationDate(row.scan_date ?? row.period_end_date);
        if (!date || date > through) continue;
        const quarter = `${date.slice(0, 4)}-${quarterNumber(date)}`;
        const existing = byQuarter.get(quarter);
        if (!existing || existing.date < date) byQuarter.set(quarter, { date, row });
    }
    return byQuarter;
}

export function MetricComparison({ market, ticker, loaded, selected, onSelect, showHistory }: {
    market: Market;
    ticker: string;
    loaded: Loaded | null | undefined;
    selected: ConditionId | null;
    onSelect: (id: ConditionId) => void;
    showHistory: boolean;
}) {
    const t = useTranslations('analysis.buildGap');
    const analysis = useTranslations('analysis');
    const locale = useLocale();
    const discoveryText = useDiscoveryText();
    const words = buildWords(discoveryText, market);
    const metric = selected && isTrendMetric(selected) ? selected : initialTrendMetric(loaded);
    const options = PRIMARY_METRICS.includes(metric) ? PRIMARY_METRICS : [...PRIMARY_METRICS, metric];
    const load = useMemo(() => showHistory && ticker ? async (signal: AbortSignal) => {
        const payload = await apiRequest(scanPath({ market, ticker }, 'monthly'), { signal });
        if (payload.success !== true || !Array.isArray(payload.data)) throw new Error('Archive unavailable');
        return quarterlyScans(payload.data, market, ticker);
    } : null, [market, ticker, showHistory]);
    const { result, retry } = useClientQuery(load);
    const chart = historyQuarterEnds(seoulDate(), 6).map(end => {
        const quarter = quarterNumber(end);
        const observation = result?.data?.get(`${end.slice(0, 4)}-${quarter}`);
        return { label: `${end.slice(2, 4)} Q${quarter}`, value: observation ? historyValue(observation.row, market, metric) : null, date: observation?.date };
    });
    const points = chart.flatMap(entry => entry.value == null ? [] : [entry.value]);
    const check = loaded?.state === 'gap' ? loaded.gap.checks.find(check => check.skill === metric) : undefined;
    const archivedObservation = chart.filter(entry => entry.value != null).at(-1);
    const fromBuild = loaded?.state === 'gap' && check?.value != null;
    const latestValue = fromBuild ? check.value : archivedObservation?.value;
    const latestDate = fromBuild ? valuationDate(loaded.gap.scanDate) : archivedObservation?.date;
    const dateLabel = latestDate && new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeZone: 'UTC' }).format(new Date(latestDate));
    const recipe = loaded?.state === 'gap' ? loaded.recipe : null;
    const skill = recipe ? discoverySkillsFor(market, recipe.strategy, recipe.progression).find(skill => skill.id === metric) : undefined;
    const selectedLevel = check && !check.off ? check.level : 0;
    const level = selectedLevel ? skill?.levels(market)[selectedLevel - 1] : undefined;
    const filter = METRICS[metric];
    const standardBound = filter && level ? level.patch[filter] : undefined;
    const appliedPreset = check && selectedLevel ? presetBounds(check, recipe?.strategy ?? null) : undefined;
    const bounds = !selectedLevel ? [] : appliedPreset?.map(([, bound]) => bound)
        ?? (typeof standardBound === 'number' ? [standardBound] : []);
    const constraint = check && selectedLevel && skill
        ? presetCriterion(check, recipe?.strategy ?? null, locale) ?? words.levelLabel(skill, selectedLevel - 1)
        : t('reference');
    const format = (value: number) => value.toLocaleString(locale, { maximumFractionDigits: 2 });
    const unit = (value: number) => {
        if (metric === 'roe' || metric === 'w52') return `${format(value)}%`;
        if (metric === 'mktcap' || metric === 'liquid') {
            return market === 'US' ? t('nowMillions', { value: format(value) })
                : t('nowBillions', { value: format(locale === 'en' ? value / 10 : value) });
        }
        return metric === 'graham' ? format(value) : analysis('multiple', { value: format(value) });
    };
    const low = Math.min(...points, ...bounds), high = Math.max(...points, ...bounds);
    const margin = (high - low) / 8 || Math.max(Math.abs(high), 1) / 8;

    return (
        <div className={styles.metricPanel}>
            <div className={styles.metricControls} role="group" aria-label={t('trend')}>
                {options.map(id => (
                    <button className="service-button-quiet" type="button" key={id} aria-pressed={metric === id} onClick={() => onSelect(id)}>{words.icon(id)}</button>
                ))}
            </div>
            <dl className={styles.metricSummary}>
                <div>
                    <dt>{t(latestValue == null ? 'scanValue' : fromBuild ? 'buildScanValue' : 'archiveScanValue')}</dt>
                    <dd>{latestValue == null ? '—' : unit(latestValue)}{dateLabel && <time className={styles.scanDate} dateTime={latestDate}>{dateLabel}</time>}</dd>
                </div>
                <div><dt>{t('threshold')}</dt><dd>{constraint}</dd></div>
            </dl>
            {!showHistory ? <p className={styles.muted}>{t('historyLogin')}</p> :
                !result ? <p className={styles.muted} role="status">{t('historyLoading')}</p> :
                    result.error ? <div><p className={styles.muted}>{t('historyError')}</p><button type="button" className="service-button-quiet" onClick={retry}>{analysis('retry')}</button></div> :
                        !points.length ? <p className={styles.muted}>{t('noHistory')}</p> : <>
                            <div className={styles.chart} aria-hidden="true">
                                <ResponsiveContainer width="100%" height="100%">
                                    <LineChart data={chart} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                                        <CartesianGrid vertical={false} stroke="var(--service-line)" strokeDasharray="3 4" />
                                        <XAxis dataKey="label" stroke="var(--service-muted)" fontSize={11} tickLine={false} axisLine={false} />
                                        <YAxis domain={[low - margin, high + margin]} width={44} stroke="var(--service-muted)" fontSize={11} tickLine={false} axisLine={false} tickFormatter={format} />
                                        {bounds.map(value => <ReferenceLine key={value} y={value} stroke="var(--service-accent-ink)" strokeWidth={1.5} strokeDasharray="5 4" />)}
                                        <Tooltip
                                            contentStyle={{ background: 'var(--service-panel)', color: 'var(--service-ink)', borderColor: 'var(--service-line)' }}
                                            labelFormatter={(_, entries) => entries[0]?.payload.date ?? ''}
                                            formatter={value => typeof value === 'number' ? unit(value) : '—'}
                                        />
                                        <Line type="linear" dataKey="value" name={words.icon(metric)} stroke="var(--service-ink)" strokeWidth={2} dot={{ r: 3, fill: 'var(--service-panel)' }} isAnimationActive={false} />
                                    </LineChart>
                                </ResponsiveContainer>
                            </div>
                            <p className={styles.muted}>{t('archiveBasis')}{bounds.length > 0 && ` · ${t('archiveThreshold')}`}</p>
                            <dl className={styles.observations}>
                                {chart.map(point => <div key={point.label}><dt title={point.date}>{point.label}</dt><dd>{point.value == null ? '—' : unit(point.value)}</dd></div>)}
                            </dl>
                        </>}
        </div>
    );
}

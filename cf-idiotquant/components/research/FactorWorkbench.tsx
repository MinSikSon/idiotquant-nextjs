'use client';

import { useCallback, useMemo, useState, useSyncExternalStore } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { FACTORS, DEFAULT_RULES, rankFactors, parseResearchCsv, backtestFactors, scanResearchRows, ResearchError, type FactorRule, type ResearchRow } from '@/lib/research/strategy';
import { getScanDailyList } from '@/lib/features/algorithmTrade/algorithmTradeAPI';

const STORAGE_KEY = 'idiotquant:factor-rules:v1';
const getServerRules = () => null;
function getStoredRules() {
    try { return localStorage.getItem(STORAGE_KEY); }
    catch { return null; }
}
function subscribeToStoredRules(onChange: () => void) {
    function changed(event: StorageEvent) {
        if (event.key === null || event.key === STORAGE_KEY) onChange();
    }
    window.addEventListener('storage', changed);
    return () => window.removeEventListener('storage', changed);
}
function parseFactorRules(raw: string | null): FactorRule[] {
    try {
        const stored = JSON.parse(raw ?? 'null');
        if (Array.isArray(stored) && stored.length === FACTORS.length && stored.every((r, i) => r?.key === FACTORS[i].key && Number.isFinite(r.weight) && r.weight >= 0 && typeof r.lower === 'boolean' && (r.min == null || Number.isFinite(r.min)) && (r.max == null || Number.isFinite(r.max)))) return stored;
    } catch { /* 저장된 조건이 없으면 기본 조합을 사용한다. */ }
    return DEFAULT_RULES;
}

const inputClass = 'w-full rounded border border-neutral-200 bg-white px-2 py-2 text-base tabular-nums dark:border-surface-dark-border dark:bg-surface-dark-card sm:text-sm';
const buttonClass = 'rounded border border-neutral-200 px-3 py-2 text-sm hover:border-brand dark:border-surface-dark-border';
const display = (value: number, locale: string) => Number.isFinite(value) ? value.toLocaleString(locale, { maximumFractionDigits: 2 }) : '—';
const isoDate = (value: string) => /^\d{8}$/.test(value) ? `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6)}` : value;

function download(name: string, text: string) {
    const url = URL.createObjectURL(new Blob(['\uFEFF' + text], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = name; link.click();
    URL.revokeObjectURL(url);
}

export default function FactorWorkbench({ items, scanDate, country, isAdmin, availableDates, appearance }: {
    items: Record<string, any>[]; scanDate: string | null; country: 'KR' | 'US'; isAdmin: boolean; availableDates: string[];
    appearance?: { panel: string; action: string; primary: string; input: string };
}) {
    const t = useTranslations('research');
    const locale = useLocale();
    // 계산 함수가 던진 ResearchError 는 그 언어로 다시 읽는다. 그 밖의 오류는 기본 문구로 보인다.
    const message = (e: unknown, fallback: string) => e instanceof ResearchError ? t(`errors.${e.code}` as 'errors.checkRules', e.values) : fallback;
    const snapshotScope = useMemo(() => ({ country, version: 0 }), [country]);
    const storedRules = useSyncExternalStore(subscribeToStoredRules, getStoredRules, getServerRules);
    const defaultRules = useMemo(() => parseFactorRules(storedRules), [storedRules]);
    const [editedRules, setRules] = useState<FactorRule[] | null>(null);
    const rules = editedRules ?? defaultRules;
    const [history, setHistory] = useState<ResearchRow[]>([]);
    const [source, setSource] = useState('');
    const [start, setStart] = useState(''); const [end, setEnd] = useState('');
    const [topN, setTopN] = useState(10); const [rebalance, setRebalance] = useState(20); const [costBps, setCostBps] = useState(10);
    const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [notice, setNotice] = useState('');
    const [calculation, setCalculation] = useState<{
        result: ReturnType<typeof backtestFactors>;
        rules: FactorRule[];
        history: ResearchRow[];
        topN: number;
        rebalance: number;
        costBps: number;
    } | null>(null);
    const [historyCountry, setHistoryCountry] = useState(country);
    const bindWorkbench = useCallback((node: HTMLDetailsElement | null) => {
        if (!node) return;
        return () => { snapshotScope.version++; };
    }, [snapshotScope]);
    if (historyCountry !== country) {
        setHistoryCountry(country);
        setHistory([]);
        setSource('');
        setCalculation(null);
        setError('');
        setBusy(false);
    }
    if (calculation && (
        calculation.rules !== rules || calculation.history !== history ||
        !Object.is(calculation.topN, topN) || !Object.is(calculation.rebalance, rebalance) ||
        !Object.is(calculation.costBps, costBps)
    )) {
        setCalculation(null);
    }
    const result = calculation?.result;
    const ranking = useMemo(() => {
        try { return { rows: scanDate ? rankFactors(scanResearchRows(items, isoDate(scanDate)), rules) : [], error: '' }; }
        catch (e) { return { rows: [], error: message(e, t('errors.checkRules')) }; }
        // eslint-disable-next-line react-hooks/exhaustive-deps -- message 는 t 로만 바뀐다.
    }, [items, scanDate, rules, t]);
    const change = (key: string, patch: Partial<FactorRule>) => setRules(current => (current ?? defaultRules).map(rule => rule.key === key ? { ...rule, ...patch } : rule));
    async function readFile(file?: File) {
        if (!file) return;
        const version = ++snapshotScope.version;
        setError(''); setBusy(true);
        try {
            if (file.size > 10 * 1024 * 1024) throw new ResearchError('fileSize');
            const text = await file.text();
            if (version !== snapshotScope.version) return;
            const rows = parseResearchCsv(text);
            if (new Set(rows.map(row => row.date)).size < 3) throw new ResearchError('fewDates');
            setHistory(rows); setSource(t('fileSource', { name: file.name, count: rows.length }));
        } catch (e) { if (version !== snapshotScope.version) return; setHistory([]); setSource(''); setError(message(e, t('errors.readCsv'))); }
        finally { if (version === snapshotScope.version) setBusy(false); }
    }
    async function loadSnapshots() {
        if (!isAdmin || busy) return;
        const version = ++snapshotScope.version;
        setError(''); setBusy(true); setHistory([]); setSource('');
        try {
            const dates = availableDates.filter(date => isoDate(date) >= start && isoDate(date) <= end).sort();
            if (!start || !end || start > end || dates.length < 3) throw new ResearchError('period');
            if (dates.length > 120) throw new ResearchError('tooManySnapshots');
            const rows: ResearchRow[] = [];
            for (const date of dates) {
                const response = await getScanDailyList(date, 'all', 2500, snapshotScope.country);
                if (version !== snapshotScope.version) return;
                if (response?.success === false || !Array.isArray(response?.data) || !response.data.length) throw new ResearchError('snapshotRead', { date: isoDate(date) });
                if (String(response.meta?.scanDate ?? '').replaceAll('-', '') !== date || response.data.some((row: any) => String(row.scan_date).replaceAll('-', '') !== date)) throw new ResearchError('snapshotNotFinal', { date: isoDate(date) });
                if (Number(response.meta?.matched ?? 0) > response.data.length) throw new ResearchError('snapshotPartial', { date: isoDate(date) });
                rows.push(...scanResearchRows(response.data, isoDate(date)));
                setNotice(t('loadingRows', { count: rows.length }));
            }
            setHistory(rows); setSource(t('scanSource', { country, dates: String(dates.length), count: rows.length })); setNotice('');
        } catch (e) { if (version !== snapshotScope.version) return; setError(message(e, t('errors.snapshotFailed'))); setNotice(''); }
        finally { if (version === snapshotScope.version) setBusy(false); }
    }
    function run() {
        setError(''); setCalculation(null);
        try {
            setCalculation({ result: backtestFactors(history, rules, topN, rebalance, costBps), history, rules, topN, rebalance, costBps });
        }
        catch (e) { setError(message(e, t('errors.checkBacktest'))); }
    }
    const historyDates = [...new Set(history.map(row => row.date))].sort();
    return (
        <details ref={bindWorkbench} className={`service-container ${appearance?.panel ?? ""} mb-6 px-4 py-4 sm:px-6`}>
            <summary className="min-h-11 cursor-pointer content-center text-sm font-semibold">{t('summary')}</summary>
            <div className="mt-5 space-y-6">
                <p className="text-sm leading-6 text-neutral-500">{t('intro', { count: items.length })}</p>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {rules.map(rule => <fieldset key={rule.key} className="rounded-lg border border-neutral-200 p-3 dark:border-surface-dark-border">
                        <legend className="px-1 text-sm font-medium">{t(`factors.${rule.key}`)}</legend>
                        <div className="grid grid-cols-3 gap-2">
                            <label className="text-xs text-neutral-500">{t('weight')}<input aria-label={t('fieldLabel', { factor: rule.key, field: t('weight') })} type="number" min="0" max="100" value={rule.weight} onChange={e => change(rule.key, { weight: Number(e.target.value) })} className={`mt-1 ${inputClass} ${appearance?.input ?? ""}`} /></label>
                            <label className="text-xs text-neutral-500">{t('min')}<input aria-label={t('fieldLabel', { factor: rule.key, field: t('min') })} type="number" step="any" value={rule.min ?? ''} onChange={e => change(rule.key, { min: e.target.value === '' ? undefined : Number(e.target.value) })} placeholder={t('none')} className={`mt-1 ${inputClass} ${appearance?.input ?? ""}`} /></label>
                            <label className="text-xs text-neutral-500">{t('max')}<input aria-label={t('fieldLabel', { factor: rule.key, field: t('max') })} type="number" step="any" value={rule.max ?? ''} onChange={e => change(rule.key, { max: e.target.value === '' ? undefined : Number(e.target.value) })} placeholder={t('none')} className={`mt-1 ${inputClass} ${appearance?.input ?? ""}`} /></label>
                        </div>
                        <label className="mt-3 flex items-center gap-2 text-xs text-neutral-500">{t('rankBy')}<select aria-label={t('rankDirection', { factor: rule.key })} value={rule.lower ? 'low' : 'high'} onChange={e => change(rule.key, { lower: e.target.value === 'low' })} className="rounded border border-neutral-200 bg-transparent p-1 dark:border-surface-dark-border"><option value="low">{t('lowerFirst')}</option><option value="high">{t('higherFirst')}</option></select></label>
                    </fieldset>)}
                </div>
                <div className="flex flex-wrap gap-2">
                    <button type="button" className={appearance?.action ?? buttonClass} onClick={() => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(rules)); setNotice(t('saved')); } catch { setError(t('errors.storage')); } }}>{t('save')}</button>
                    <button type="button" className={appearance?.action ?? buttonClass} onClick={() => { setRules(DEFAULT_RULES); setNotice(t('resetDone')); }}>{t('reset')}</button>
                </div>
                {notice && <p role="status" className="text-sm text-brand-ink">{notice}</p>}
                <div>
                    <h3 className="text-sm font-semibold">{t('rankingHeading', { count: String(ranking.rows.length) })}</h3>
                    <p className="mt-2 text-xs leading-6 text-neutral-500">{t('rankingNote')}</p>
                    {ranking.error && <p role="status" className="mt-2 text-sm text-neutral-500">{ranking.error}</p>}
                    <ol className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {ranking.rows.slice(0, topN).map((row, i) => <li key={row.ticker} className="flex justify-between gap-3 rounded border border-neutral-200 p-3 text-sm dark:border-surface-dark-border"><Link href={`/analyze?ticker=${encodeURIComponent(country === 'KR' ? row.name || row.ticker : row.ticker)}`} className="min-w-0 truncate hover:text-brand-ink">{i + 1}. {row.name || row.ticker}</Link><span className="tabular-nums text-neutral-500">{display(row.score, locale)}</span></li>)}
                    </ol>
                </div>
                <section aria-label={t('historyLabel')} className="border-t border-neutral-200 pt-6 dark:border-surface-dark-border">
                    <h3 className="text-base font-semibold">{t('historyHeading')}</h3>
                    <p className="mt-2 text-sm leading-6 text-neutral-500">{t('historyIntro')}</p>
                    <div className="mt-4 flex flex-wrap items-center gap-3">
                        <label className="text-sm">{t('csvInput')}<input type="file" accept=".csv,text/csv" disabled={busy} onChange={e => { void readFile(e.target.files?.[0]); e.target.value = ''; }} className="mt-2 block max-w-full text-sm" /></label>
                        <button type="button" className={appearance?.action ?? buttonClass} onClick={() => download('factor-history-template.csv', 'date,available_date,ticker,name,close,pbr,per,roe,ncav_ratio,momentum20,momentum60\n')}>{t('template')}</button>
                    </div>
                    <details ref={bindWorkbench} className="mt-4 text-xs leading-6 text-neutral-500"><summary className="cursor-pointer">{t('csvGuide')}</summary><p className="mt-2">{t('csvGuideBody')}</p></details>
                    {isAdmin && <div className="mt-4 flex flex-wrap items-end gap-3">
                        <label className="text-xs text-neutral-500">{t('scanStart')}<input type="date" value={start} onChange={e => setStart(e.target.value)} className={`mt-1 ${inputClass} ${appearance?.input ?? ""}`} /></label>
                        <label className="text-xs text-neutral-500">{t('scanEnd')}<input type="date" value={end} onChange={e => setEnd(e.target.value)} className={`mt-1 ${inputClass} ${appearance?.input ?? ""}`} /></label>
                        <button type="button" className={appearance?.action ?? buttonClass} disabled={busy} onClick={() => void loadSnapshots()}>{busy ? t('loading') : t('loadScans')}</button>
                    </div>}
                    {source && <p className="mt-3 text-xs text-neutral-500">{source} · {historyDates[0]} ~ {historyDates.at(-1)}</p>}
                    <div className="mt-5 grid gap-3 sm:grid-cols-3">
                        <label className="text-xs text-neutral-500">{t('holdings')}<input type="number" min="1" max="100" value={topN} onChange={e => setTopN(Number(e.target.value))} className={`mt-1 ${inputClass} ${appearance?.input ?? ""}`} /></label>
                        <label className="text-xs text-neutral-500">{t('rebalance')}<input type="number" min="1" value={rebalance} onChange={e => setRebalance(Number(e.target.value))} className={`mt-1 ${inputClass} ${appearance?.input ?? ""}`} /></label>
                        <label className="text-xs text-neutral-500">{t('cost')}<input type="number" min="0" max="500" step="any" value={costBps} onChange={e => setCostBps(Number(e.target.value))} className={`mt-1 ${inputClass} ${appearance?.input ?? ""}`} /></label>
                    </div>
                    <p className="mt-3 text-xs leading-6 text-neutral-500">{t('method')}</p>
                    <button type="button" disabled={busy || !history.length} onClick={run} className={`mt-4 disabled:opacity-40 ${appearance?.primary ?? "service-button bg-brand px-4 py-2 text-sm font-medium text-brand-on"}`}>{t('run')}</button>
                    {error && <p role="alert" className="mt-3 text-sm text-rose-600 dark:text-rose-400">{error}</p>}
                    {result && <div className="mt-5 space-y-4">
                        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">{[[t('totalReturn'), result.totalReturn], [t('cagr'), result.cagr], [t('mdd'), result.mdd], [t('totalCosts'), result.totalCosts]].map(([label, value]) => <div key={String(label)}><dt className="text-xs text-neutral-500">{label}</dt><dd className="mt-1 text-base font-semibold tabular-nums">{value == null ? t('underYear') : `${display(value as number, locale)}%`}</dd></div>)}</dl>
                        <p className="text-xs leading-6 text-neutral-500">{t('resultNote', { trades: String(result.trades) })}</p>
                        <div className="max-h-72 overflow-auto"><table className="w-full text-left text-xs"><thead><tr><th className="p-2">{t('evalDate')}</th><th className="p-2">{t('assetIndex')}</th><th className="p-2">{t('signalDate')}</th><th className="p-2">{t('held')}</th></tr></thead><tbody>{result.curve.map(point => <tr key={point.date} className="border-t border-neutral-200 dark:border-surface-dark-border"><td className="p-2 whitespace-nowrap">{point.date}</td><td className="p-2 tabular-nums">{display(point.value * 100, locale)}</td><td className="p-2 whitespace-nowrap">{point.signalDate || '—'}</td><td className="p-2 break-all">{point.holdings.join(', ') || t('cash')}</td></tr>)}</tbody></table></div>
                        <a className="inline-block text-xs text-brand-ink underline underline-offset-4" href="https://www.cfainstitute.org/insights/professional-learning/refresher-readings/2026/backtesting-and-simulation" target="_blank" rel="noreferrer">{t('biasLink')}</a>
                    </div>}
                </section>
            </div>
        </details>
    );
}

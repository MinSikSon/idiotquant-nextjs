'use client';

import { useClientClock } from "@/lib/utils/clientClock";
import { useCallback, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { usePolling } from "@/lib/utils/usePolling";
import Link from 'next/link';
import { Activity, ArrowLeft, Check, ChevronRight, Clock, Database, RefreshCw, X } from 'lucide-react';
import { PageHeader, PAGE_WIDTH } from '@/components/pageHeader';
import { cn } from '@/lib/utils';
import { fetchOperations, operationStatus, stepStatus,
    type OperationDetail, type OperationJob, type OperationRun, type OperationStage,
    type OperationStatus, type OperationsOverview, type OperationsPage } from '@/lib/features/algorithmTrade/operations';
import styles from './tradingOperations.module.css';
import AdminOrderReviews from './adminOrderReviews';

const JOBS: { id: OperationJob }[] = [{ id: 'trade' }, { id: 'scan' }, { id: 'archive' }, { id: 'scheduler' }];
const CONTEXT_KEYS = ['symbol', 'group_id', 'side', 'dca', 'quantity', 'price', 'points_before', 'points_after', 'active_count', 'stock_count', 'monthly_budget_krw',
    'refill_stock_index', 'ncav_ratio', 'loop_limit', 'cursor', 'total', 'count', 'period', 'period_label', 'cutoff', 'source', 'scan_date', 'account_count', 'kind',
    'group_budget_krw', 'per_tick_krw', 'per_stock_krw', 'min_per', 'max_pbr', 'min_pbr', 'min_eps', 'min_bps', 'portfolio_weight', 'broker_code',
    'excluded_min_tomv', 'excluded_min_bps', 'excluded_min_eps', 'excluded_min_pbr', 'excluded_min_per', 'excluded_max_pbr',
    'excluded_call_warrants', 'excluded_keyword', 'excluded_active_count'] as const;
type ContextKey = (typeof CONTEXT_KEYS)[number];
function Badge({ status }: { status: OperationStatus }) {
    const t = useTranslations('admin.trading');
    return <span className={cn(styles.badge, styles[status])}>{t(`status.${status}`)}</span>;
}
function Mark({ status }: { status: OperationStatus }) {
    return <span className={cn(styles.point, styles[status])} aria-hidden="true">{status === 'completed' ? <Check size={11} /> : status === 'failed' || status === 'partial' ? <X size={11} /> : status === 'running' ? <span /> : status === 'skipped' ? '−' : status === 'unknown' ? '?' : ''}</span>;
}
function Connection({ label, values }: { label: string; values?: string[] }) {
    const t = useTranslations('admin.trading');
    return <div><dt>{label}</dt><dd>{values?.length ? values.map(value => <code key={value}>{value}</code>) : t('none')}</dd></div>;
}

export default function TradingOperationsDashboard() {
    const t = useTranslations('admin.trading');
    const locale = useLocale();
    const contextLabel = (key: string) => (CONTEXT_KEYS as readonly string[]).includes(key) ? t(`context.${key as ContextKey}`) : key;
    const time = (value: number | null, full = false) => value ? new Date(value).toLocaleString(locale, {
        timeZone: 'Asia/Seoul', ...(full ? { month: '2-digit', day: '2-digit' } : {}), hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
    }) : t('noRecord');
    const duration = (start: number, end: number) => t('seconds', { value: Math.max(0, (end - start) / 1000).toLocaleString(locale, { maximumFractionDigits: 1 }) });
    const runTitle = (run: OperationRun) => run.user_id ? t('account', { id: run.user_id.slice(0, 8) }) : `${run.country ? `${run.country} · ` : ''}${t(`jobs.${run.job}`)}`;
    const [job, setJob] = useState<OperationJob>('trade');
    const [country, setCountry] = useState<'KR' | 'US'>('KR');
    const [cursor, setCursor] = useState<OperationsPage['next_cursor']>(null);
    const [selectedId, setSelectedId] = useState('');
    const [selectedStage, setSelectedStage] = useState<string | null>(null);
    const [refresh, setRefresh] = useState(0);
    const [overview, setOverview] = useState<{ key: string; data: OperationsOverview; receivedAt: number } | null>(null);
    const [page, setPage] = useState<{ key: string; data: OperationsPage } | null>(null);
    const [detail, setDetail] = useState<OperationDetail | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [detailError, setDetailError] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const clock = useClientClock(1000);
    const now = overview ? overview.data.server_time + Math.max(0, clock - overview.receivedAt) : clock;
    const query = new URLSearchParams({ job, country, ...(cursor ? { cursor: JSON.stringify(cursor) } : {}) }).toString();
    const runs = page?.key === query ? page.data.items : [];
    const meta = overview?.key === country ? overview.data : null;
    const id = selectedId || runs[0]?.id || '';
    const run = detail?.id === id ? detail : null;

    const loadOverview = useCallback(async (signal: AbortSignal) => {
        setLoading(true);
        const results = await Promise.allSettled([
            fetchOperations<OperationsOverview>(`status?country=${country}`, signal),
            fetchOperations<OperationsPage>(`runs?${query}`, signal),
        ]);
        if (signal.aborted) return;
        const [statusResult, pageResult] = results;
        if (statusResult.status === 'fulfilled') {
            setOverview({ key: country, data: statusResult.value, receivedAt: Date.now() });
        }
        if (pageResult.status === 'fulfilled') setPage({ key: query, data: pageResult.value });
        const failed = results.find(result => result.status === 'rejected');
        setError(failed?.status === 'rejected' ? (failed.reason instanceof Error ? failed.reason.message : t('queryFailed')) : null);
        setLoading(false);
    }, [country, query]);
    usePolling(loadOverview, 30_000, 'visibilitychange', !cursor, refresh);

    const finishedRequest = useRef<AbortSignal>();
    const loadDetail = useCallback(async (signal: AbortSignal) => {
        if (finishedRequest.current === signal) return;
        try {
            const data = await fetchOperations<OperationDetail>(`runs/${encodeURIComponent(id)}`, signal);
            if (!signal.aborted) {
                if (data.finished_at != null) finishedRequest.current = signal;
                setDetail(data); setDetailError(null);
            }
        } catch (failure) {
            if (!signal.aborted) setDetailError(failure instanceof Error ? failure.message : t('detailFailed'));
        }
    }, [id]);
    // Pull a finished run on selection/manual refresh, then stop polling it.
    usePolling(id ? loadDetail : null, 5000, 'visibilitychange', true, refresh);

    function chooseJob(next: OperationJob) { setJob(next); setCursor(null); setSelectedId(''); setSelectedStage(null); }
    function chooseCountry(next: 'KR' | 'US') { setCountry(next); setCursor(null); setSelectedId(''); setSelectedStage(null); }
    function chooseRun(next: string) { setSelectedId(next); setSelectedStage(null); setDetailError(null); }
    const stages = meta?.stages[job] ?? [];
    const stageId = selectedStage ?? run?.current_stage ?? stages[0]?.id;
    const stage = stages.find(item => item.id === stageId);
    const step = run?.steps.filter(item => !item.parent_stage && item.stage === stageId).at(-1);
    const children = run?.steps.filter(item => item.parent_stage === stageId) ?? [];
    const selectedStatus = run ? stepStatus(step, run, now) : 'pending';
    const reason = (code: string | null | undefined) => code ? meta?.reasons[code] ?? code : null;
    const accounts = Array.from(new Map(runs.map(item => [item.user_id ?? item.id, item] as const).reverse()).values()).sort((a, b) => b.started_at - a.started_at);
    const sidebar = job === 'trade' ? accounts : runs.slice(0, 10);
    const attachSelectedStage = useCallback((selected: HTMLButtonElement | null) => {
        const container = selected?.closest<HTMLElement>('[data-trading-timeline]');
        if (!selected || !container) return;
        const reveal = () => {
            const target = selected.getBoundingClientRect();
            const bounds = container.getBoundingClientRect();
            container.scrollTo({ left: container.scrollLeft + target.left - bounds.left - (container.clientWidth - target.width) / 2 });
        };
        reveal();
        const observer = new ResizeObserver(reveal);
        observer.observe(container);
        return () => observer.disconnect();
    }, []);
    const scheduler = meta?.scheduler;
    const schedulerStale = scheduler && now - scheduler.started_at >= 180_000;
    const currentWindow = meta?.schedule.windows[country];
    const hasOldData = !!error || !!detailError;

    return <>
        <PageHeader width="content" icon={<Activity size={18} />} title={t("title")} />
        <main className={cn(PAGE_WIDTH.content, styles.dashboard)}>
            <div className={styles.toolbar}><Link href="/admin" className={styles.back}><ArrowLeft size={14} />{t('adminHome')}</Link><div className={styles.refresh}><button onClick={() => setRefresh(value => value + 1)} disabled={loading} className={styles.button}><RefreshCw size={13} className={loading ? 'animate-spin' : ''} />{t('refresh')}</button></div></div>
            {(error || detailError) && <div role="alert" className={styles.error}>{error || detailError} {(meta || run) && `· ${t('staleData')}`}</div>}
            <AdminOrderReviews refresh={refresh} />
            <div className={styles.stats}>
                <div className={styles.stat}><p>{t('scheduler')}</p><strong>{!meta ? t('checking') : !meta.scheduler_enabled ? 'OFF' : !scheduler ? t('noRun') : schedulerStale ? t('noRunRecent') : t('onEveryMinute')}</strong><small>{t('lastEntry', { time: time(scheduler?.started_at ?? null) })}</small></div>
                <div className={styles.stat}><p>{t('tradeSchedule', { country })}</p><strong>{currentWindow ? `${String(currentWindow.start).padStart(2, '0')}:00 ~ ${String(currentWindow.end).padStart(2, '0')}:00` : t('checking')}</strong><small>{t('scheduleNote')}</small></div>
                <div className={styles.stat}><p>{t('scanTarget')}</p><strong>{meta ? t('marketOf', { country: meta.scan_country }) : t('checking')}</strong><small>{t('scanNote')}</small></div>
            </div>
            <div className={styles.workbar}><div role="group" aria-label={t("watchJob")} className={styles.tabs}>{JOBS.map(item => <button key={item.id} aria-pressed={job === item.id} onClick={() => chooseJob(item.id)}>{t(`jobs.${item.id}`)}</button>)}</div><div role="group" aria-label={t("selectMarket")} className={styles.markets}>{(['KR', 'US'] as const).map(value => <button key={value} aria-pressed={country === value} onClick={() => chooseCountry(value)}>{value} {value === 'KR' ? t('korea') : t('usa')}</button>)}</div></div>
            <div className={styles.layout}>
                <aside className={styles.sidebar}><h2>{job === 'trade' ? cursor ? t('accountsInRange') : t('recentByAccount') : t('recentRuns')}<small>{t('items', { count: sidebar.length })}</small></h2>
                    {!runs.length && <p className={styles.empty}>{loading ? t('loadingRuns') : t('noRuns')}</p>}
                    {sidebar.map(item => <button key={item.id} className={styles.account} aria-pressed={run?.user_id && job === 'trade' ? item.user_id === run.user_id : id === item.id} onClick={() => chooseRun(item.id)}><strong>{runTitle(item)}</strong><span>{time(item.started_at)}<Badge status={operationStatus(item, now)} /></span><small>{meta?.stages[job].find(stage => stage.id === item.current_stage)?.label ?? reason(item.reason) ?? t('checkRecord')}</small></button>)}
                    <p className={styles.sideFoot}>{job === 'trade' ? t('parallelNote') : t('selectNote')}</p>
                    <div className={styles.pagination}>{cursor && <button className={styles.button} onClick={() => { setCursor(null); chooseRun(''); }}>{t('latest')}</button>}{page?.key === query && page.data.next_cursor && <button className={styles.button} onClick={() => { setCursor(page.data.next_cursor); chooseRun(''); }}>{t('older')}<ChevronRight size={12} /></button>}</div>
                </aside>
                <div className={styles.content}>
                    <section className={styles.panel} aria-label={t("progress")}><div className={styles.panelHead}><div><h2>{run ? runTitle(run) : t('selectRun')}</h2><p>{run ? `${time(run.started_at, true)} KST · ${run.country ?? t('all')}${run.user_id ? ` · ${run.user_id}` : ''}` : t('progressHint')}</p></div><label className={styles.history}>{t('runTime')}<select value={id} onChange={event => chooseRun(event.target.value)} aria-label={t('runToView')}><option value="" disabled>{t('chooseRun')}</option>{runs.map(item => <option key={item.id} value={item.id}>{time(item.started_at, true)} · {runTitle(item)} · {t(`status.${operationStatus(item, now)}`)}</option>)}</select></label></div>
                        {stages.length > 0 && <div className={styles.timelineScroll} data-trading-timeline><ol className={styles.timeline}>{stages.map(item => { const record = run?.steps.filter(step => !step.parent_stage && step.stage === item.id).at(-1); const status = run ? stepStatus(record, run, now) : 'pending'; return <li key={item.id} className={cn(record && record.status !== 'skipped' && styles.connected)}><button ref={stageId === item.id ? attachSelectedStage : undefined} onClick={() => setSelectedStage(item.id)} aria-pressed={stageId === item.id} aria-label={`${item.label} · ${t(`status.${status}`)}`}><Mark status={status} /><span>{item.label}</span><small>{t(`status.${status}`)}</small></button></li>; })}</ol></div>}
                        <div className={styles.current} aria-live="polite">{run ? <><Badge status={operationStatus(run, now)} /><span>{reason(run.reason) ?? (operationStatus(run, now) === 'unknown' ? t('unknownStatus') : meta?.stages[job].find(stage => stage.id === run.current_stage)?.label ?? t('preparing'))}{run.context.symbol && ` · ${run.context.symbol}`}</span><small>{duration(run.started_at, run.finished_at ?? now)}</small></> : <span>{loading ? t('loading') : t('noRecords')}</span>}</div>
                        <p className={styles.note}>{t('stageNote')}</p>
                    </section>
                    {stage && <section className={styles.panel}><div className={styles.panelHead}><h2>{t('internal', { stage: stage.label })}</h2>{run && <Badge status={selectedStatus} />}</div><p className={styles.description}>{stage.description}</p>
                        {(reason(step?.reason) || (!step && run?.finished_at)) && <p className={styles.reason}>{reason(step?.reason) ?? reason(run?.reason) ?? t('notReached')}</p>}
                        <div className={styles.detailGrid}><div><h3>{t('internalLog')}</h3>{children.length ? <ol className={styles.children}>{children.map(child => <li key={child.seq}><Mark status={stepStatus(child, run!, now)} /><div><strong>{meta?.stages.details.find(stage => stage.id === child.stage)?.label ?? child.stage}</strong><p>{[child.context.symbol, child.context.group_id && t('pool', { id: String(child.context.group_id) }), reason(child.reason)].filter(Boolean).join(' · ')}</p><small>{time(child.started_at)} · {t(`status.${stepStatus(child, run!, now)}`)}{child.finished_at ? ` · ${duration(child.started_at, child.finished_at)}` : ''}</small>{Object.entries(child.context).filter(([key]) => !['symbol', 'group_id'].includes(key)).length > 0 && <dl className={styles.inlineContext}>{Object.entries(child.context).filter(([key]) => !['symbol', 'group_id'].includes(key)).map(([key, value]) => <div key={key}><dt>{contextLabel(key)}</dt><dd>{String(value)}</dd></div>)}</dl>}</div></li>)}</ol> : <p className={styles.description}>{step ? `${t('started', { time: time(step.started_at) })}${step.finished_at ? ` · ${t('took', { duration: duration(step.started_at, step.finished_at) })}` : ''}` : t('noStageRecord')}</p>}</div><dl className={styles.connections}><Connection label={t("functions")} values={stage.functions} /><Connection label={t("services")} values={stage.services} /><Connection label={t("storage")} values={stage.storage} />{Array.from(new Set(children.map(child => child.stage))).map(id => { const childStage: OperationStage | undefined = meta?.stages.details.find(stage => stage.id === id); return childStage ? <Connection key={id} label={childStage.label} values={[...childStage.functions, ...childStage.services, ...childStage.storage]} /> : null; })}</dl></div>
                        {step && Object.keys(step.context).length > 0 && <dl className={styles.settings}>{Object.entries(step.context).map(([key, value]) => <div key={key}><dt>{contextLabel(key)}</dt><dd>{typeof value === 'boolean' ? value ? 'ON' : 'OFF' : String(value)}</dd></div>)}</dl>}
                    </section>}
                    {run && <section className={styles.panel}><div className={styles.panelHead}><h2><Clock size={14} />{t('runLog')}</h2><span className={styles.note}>{run.id}</span></div><ol className={styles.events}>{[...run.steps].reverse().slice(0, 15).map(item => <li key={item.seq}><time>{time(item.finished_at ?? item.started_at)}</time><Badge status={stepStatus(item, run, now)} /><span>{[...stages, ...(meta?.stages.details ?? [])].find(stage => stage.id === item.stage)?.label ?? item.stage}{item.context.symbol && ` · ${item.context.symbol}`}{item.reason && ` · ${reason(item.reason)}`}</span></li>)}</ol>{run.parent_id && <p className={styles.note}>{t('scheduleBranch', { id: run.parent_id })}</p>}</section>}
                </div>
            </div>
            <footer className={styles.footer}><span><Database size={12} />{t('footer')}{hasOldData ? ` · ${t('queryFailed')}` : ''}</span><span>{t('lastResponse', { time: time(overview?.data.server_time ?? null) })}</span></footer>
        </main>
    </>;
}

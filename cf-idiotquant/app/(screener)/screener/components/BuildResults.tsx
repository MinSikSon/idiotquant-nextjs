'use client';

import { useMemo, useState, type ReactNode, type Ref } from 'react';
import { createPortal } from 'react-dom';
import { useTranslations } from 'next-intl';
import { Check, Copy, Loader2 } from 'lucide-react';
import { PriceMap } from '@/app/(watchlist)/watchlist/PriceMap';
import { StockDetailPanel, StockDetailSheet, WIDE_VIEWPORT_QUERY } from '@/app/(watchlist)/watchlist/StockDetail';
import watchlist from '@/app/(watchlist)/watchlist/watchlist.module.css';
import { scanDateLabel } from '@/lib/features/stockLikes/changes';
import { scanDateRange, type MappedStock, type PriceBasis, type PriceGroup } from '@/lib/features/stockLikes/priceMap';
import { stockListText } from '@/lib/features/capital/stockList';
import type { BuildTranslate } from '../buildWords';
import { RESULT_ORDERS, resultGroups, resultStock, type ResultOrder } from '../resultStocks';
import { SheetHead } from './SheetHead';
import land from './land.module.css';
import styles from './buildResults.module.css';

type Country = 'KR' | 'US';
type Row = Record<string, any>;

export type ResultStockActions = {
    nameOf: (row: Row) => string;
    isWatched: (row: Row) => boolean;
    onToggleWatch: (row: Row) => void;
    analysisHref: (row: Row) => string;
    onOpenAnalysis: () => void;
};

export function BuildResults({ t, ref, country, rows, total, scanDate, open, onClose, markets, onMarket, limit, onMore, status, notice, lands, footer, share, actions }: {
    t: BuildTranslate;
    ref: Ref<HTMLElement>;
    country: Country;
    rows: Row[];
    total: number;
    scanDate: string | null;
    open: boolean | undefined;
    onClose: () => void;
    markets?: { country: Country; label: string }[];
    onMarket: (country: Country) => void;
    limit: number;
    onMore?: () => void;
    status: 'loading' | 'ready' | { message: string; retry?: { label: string; run: () => void } };
    notice?: string;
    lands?: ReactNode;
    footer?: ReactNode;
    share: { strategy: string; path: string };
    actions: ResultStockActions;
}) {
    const [order, setOrder] = useState<ResultOrder>('rank');
    const [basis, setBasis] = useState<PriceBasis>('median');
    const stocks = useMemo(() => rows.map(row => resultStock(row, country === 'US', scanDate)), [rows, country, scanDate]);
    const places = useMemo(() => new Map(rows.map((row, index) => [String(row.ticker), { row, rank: index + 1 }])), [rows]);
    const groups = useMemo(() => resultGroups(stocks, order, basis, limit), [stocks, order, basis, limit]);
    const listed = groups.flatMap(group => group.stocks).map(({ item }) => ({ ticker: item.ticker, name: actions.nameOf(places.get(item.ticker)!.row) }));
    return <>
        {open && <div className={styles.dim} onClick={onClose} aria-hidden="true" />}
        <section ref={ref} tabIndex={-1} aria-label={t('results')} className={open === undefined ? styles.results : `${styles.results} ${land.panel}`} data-sheet={open === undefined ? undefined : open ? 'open' : 'closed'}
            onKeyDown={event => { if (event.key === 'Escape' && !event.defaultPrevented && event.currentTarget.contains(event.target as Node)) onClose(); }}>
            {open !== undefined && <SheetHead closeLabel={t('close')} onClose={onClose} />}
            <div className={styles.head}>
                <h2>{t('previewTitle')} {status === 'ready' && <b className="tabular-nums" aria-live="polite">{total.toLocaleString()}</b>}</h2>
                {markets && <Switch label={t('chooseMarket')} value={country} options={markets.map(market => ({ value: market.country, label: market.label }))} onChange={onMarket} />}
                {status === 'ready' && <Switch label={t('orderAria')} value={order} options={RESULT_ORDERS.map(value => ({ value, label: t(`order.${value}`) }))} onChange={setOrder} />}
                {status === 'ready' && <CopyList t={t} count={listed.length} text={() => stockListText(
                    t(scanDate ? 'copyHeading' : 'copyHeadingUndated', { strategy: share.strategy, market: t(`copyMarket.${country}`), count: listed.length, date: scanDate ? scanDateLabel(scanDate).replaceAll('.', '-') : '' }),
                    listed, t('copyFooter', { url: `${location.origin}${share.path}` }))} />}
                {open && <button type="button" className={`service-button ${styles.toMap}`} onClick={onClose}>{t('toMap')}</button>}
            </div>
            {lands && <div className={styles.lands}>{lands}</div>}
            {notice && <p className={styles.notice}>{notice}</p>}
            {status === 'loading' ? <div role="status" className={styles.empty}><Loader2 size={28} aria-hidden="true" className="animate-spin" /><span className="sr-only">{t('resultsLoading')}</span></div>
                : status !== 'ready' ? <div className={styles.empty}>
                    <p role="status">{status.message}</p>
                    {status.retry && <button type="button" className="service-button min-h-11 px-4" onClick={status.retry.run}>{status.retry.label}</button>}
                </div>
                : <ResultMap key={country} {...{ t, country, rows, stocks, groups, places, basis, limit, onMore, actions }} onBasis={setBasis} />}
            {footer}
        </section>
    </>;
}

function CopyList({ t, count, text }: { t: BuildTranslate; count: number; text: () => string }) {
    const [result, setResult] = useState<{ text: string; ok: boolean } | null>(null);
    const copy = async () => {
        const value = text();
        const ok = await navigator.clipboard.writeText(value).then(() => true, () => false);
        setResult({ text: value, ok });
    };
    const state = result?.text !== undefined && result.text === text() ? result.ok ? 'copied' : 'failed' : undefined;
    return <button type="button" className={`service-button ${styles.copy}`} data-state={state} onClick={() => void copy()}>
        {state === 'copied' ? <Check size={17} aria-hidden="true" /> : <Copy size={17} aria-hidden="true" />}
        <span aria-live="polite">{t(state === 'copied' ? 'copyDone' : state === 'failed' ? 'copyFailed' : 'copyStocks', { count })}</span>
    </button>;
}

function ResultMap({ t, country, rows, stocks, groups, places, basis, onBasis, limit, onMore, actions }: {
    t: BuildTranslate;
    country: Country;
    rows: Row[];
    stocks: ReturnType<typeof resultStock>[];
    groups: PriceGroup[];
    places: ReadonlyMap<string, { row: Row; rank: number }>;
    basis: PriceBasis;
    onBasis: (basis: PriceBasis) => void;
    limit: number;
    onMore?: () => void;
    actions: ResultStockActions;
}) {
    const w = useTranslations('watchlist');
    const s = useTranslations('screener');
    const [selected, setSelected] = useState<string | null>(null);
    const [sheetOpen, setSheetOpen] = useState(false);
    const shown = groups.flatMap(group => group.stocks);
    const active = shown.find(stock => stock.item.ticker === selected) ?? shown[0];
    const placeOf = (stock: MappedStock) => places.get(stock.item.ticker)!;
    const nameOf = (stock: MappedStock) => actions.nameOf(placeOf(stock).row);
    const scanned = scanDateRange(stocks);
    const asOf = scanned && w('asOf', { date: [...new Set([scanned.from, scanned.to])].map(date => scanDateLabel(date).slice(5)).join('~') });
    const { row } = placeOf(active);
    const detail = {
        stock: active, name: nameOf(active),
        action: { label: s(actions.isWatched(row) ? 'removeWatch' : 'addWatch'), onClick: () => actions.onToggleWatch(row) },
        analysis: { href: actions.analysisHref(row), onClick: actions.onOpenAnalysis },
    };

    return <>
        <div className={watchlist.layout}>
            <div>
                <PriceMap label={t('resultMapAria')} groups={groups} basis={basis} onBasisChange={onBasis} asOf={asOf} selected={active.item.ticker}
                    nameOf={nameOf} rankOf={stock => placeOf(stock).rank}
                    onSelect={ticker => { setSelected(ticker); setSheetOpen(!window.matchMedia(WIDE_VIEWPORT_QUERY).matches); }} />
                {onMore && <button type="button" className={`service-button ${styles.more}`} onClick={onMore}>{s('view.moreRemaining', { count: String(rows.length - limit) })}</button>}
            </div>
            <StockDetailPanel {...detail} />
        </div>
        {sheetOpen && createPortal(<StockDetailSheet {...detail} onClose={() => setSheetOpen(false)} />, document.body)}
    </>;
}

function Switch<Value extends string>({ label, value, options, onChange }: { label: string; value: Value; options: { value: Value; label: string }[]; onChange: (value: Value) => void }) {
    return <div role="group" aria-label={label} className={styles.switch}>
        {options.map(option => <button key={option.value} type="button" className="service-button-quiet" aria-pressed={option.value === value} onClick={() => onChange(option.value)}>{option.label}</button>)}
    </div>;
}

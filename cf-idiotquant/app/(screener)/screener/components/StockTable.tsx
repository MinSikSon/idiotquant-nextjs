'use client';

import { useState } from 'react';
import { useLocale } from 'next-intl';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { BuildTranslate } from '../buildWords';
import type { RankMove } from '../rankRace';
import type { CountChange } from './DiscoveryEditor';
import land from './land.module.css';
import styles from './stockTable.module.css';

export type PreviewStock = { ticker: string; name: string; pbr: number | null; roe: number | null };

export type PreviewMarket = {
    country: 'KR' | 'US';
    label: string;
    stocks: PreviewStock[];
    total: number | null;
    moves: ReadonlyMap<string, RankMove>;
    replacing: readonly string[] | null;
};

type OpenStock = (country: PreviewMarket['country'], stock: PreviewStock) => void;

const figure = (value: number | null, digits: number, unit = '') => value === null ? '—' : `${value.toFixed(digits)}${unit}`;

export function StockTable({ t, market: { country, stocks, moves }, onOpen }: { t: BuildTranslate; market: PreviewMarket; onOpen: OpenStock }) {
    return <div className={styles.table}>
        <p aria-hidden="true" className={styles.head}><span>{t('stockRank')}</span><span>{t('stockName')}</span><span>PBR</span><span>ROE</span></p>
        <ol>{stocks.map((stock, index) => {
            const move = moves.get(stock.ticker);
            return <li key={stock.ticker}>
                <button type="button" onClick={() => onOpen(country, stock)}>
                    <span>{index + 1}</span>
                    <span className={styles.name}>
                        <strong>{stock.name}</strong>
                        {move !== undefined && <em data-rise={move === 'new' || move > 0 || undefined}>{move === 'new' ? t('raceNew') : move > 0 ? `▲${move}` : `▼${-move}`}</em>}
                    </span>
                    <span><span className="sr-only">PBR </span>{figure(stock.pbr, 2)}</span>
                    <span><span className="sr-only">ROE </span>{figure(stock.roe, 1, '%')}</span>
                </button>
            </li>;
        })}</ol>
    </div>;
}

const CHANGES_SHOWN = 3;

export function LiveStocks({ t, markets, size, disabled, changes, onOpen, onShowAll }: {
    t: BuildTranslate;
    markets: PreviewMarket[];
    size: number;
    disabled: boolean;
    changes: CountChange[] | null;
    onOpen: OpenStock;
    onShowAll: (country: PreviewMarket['country']) => void;
}) {
    const locale = useLocale();
    const [chosen, setChosen] = useState(markets[0].country);
    const [open, setOpen] = useState(false);
    const market = markets.find(item => item.country === chosen) ?? markets[0];
    const top = { ...market, stocks: market.stocks.slice(0, changes ? CHANGES_SHOWN : size) };
    const count = top.stocks.length;
    const totalOf = ({ total }: PreviewMarket) => total === null ? '—' : total.toLocaleString(locale);
    if (changes) return (changes.length > 1 || changes.length > 0 && market.replacing) && <section className={styles.live} aria-label={t('previewAfter')}>
        {changes.length > 1 && <div role="group" aria-label={t('stockMarket')} className={styles.changes}>{changes.map(({ label, before, after }) => {
            const words = <>{label} {before.toLocaleString(locale)} → <b>{t('starCountAfter', { count: after })}</b></>;
            const target = markets.find(item => item.label === label);
            return target
                ? <button key={label} type="button" aria-pressed={target === market} onClick={() => setChosen(target.country)}>{words}</button>
                : <p key={label} aria-live="polite">{words}</p>;
        })}</div>}
        {market.replacing && (count > 0 ? <StockTable t={t} market={top} onOpen={onOpen} /> : <p className={styles.empty}>{t('previewEmpty')}</p>)}
    </section>;
    if (!open) return <button type="button" aria-expanded={false} data-guide-result className={`tabular-nums ${land.woodKey} ${styles.peek}`} onClick={() => setOpen(true)}>
        {markets.length > 1 ? markets.map(item => `${item.label} ${totalOf(item)}`).join(' · ') : t('livePeek', { count: totalOf(market) })}
        <ChevronUp size={18} aria-hidden="true" />
    </button>;
    return <section className={`${styles.live} ${land.panel}`} aria-label={t('previewTitle')}>
        <header>
            {markets.length > 1 && <div role="group" aria-label={t('stockMarket')} className={styles.markets}>
                {markets.map(item => <button key={item.country} type="button" aria-pressed={item === market} onClick={() => setChosen(item.country)}>{item.label}</button>)}
            </div>}
            <button type="button" aria-expanded={true} className={styles.toggle} onClick={() => setOpen(false)}><span aria-live="polite">{t('liveTop', { count: count || size })}</span><ChevronDown size={20} aria-hidden="true" /></button>
        </header>
        {count > 0 ? <StockTable t={t} market={top} onOpen={onOpen} />
            : market.total === 0 && <p className={styles.empty}>{t('previewEmpty')}</p>}
        <button type="button" className={styles.all} disabled={disabled || !market.total} onClick={() => onShowAll(market.country)}>{t('liveAll', { count: totalOf(market) })}</button>
    </section>;
}

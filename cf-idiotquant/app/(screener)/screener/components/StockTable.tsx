'use client';

import { useState } from 'react';
import { useLocale } from 'next-intl';
import type { BuildTranslate } from '../buildWords';
import type { RankMove } from '../rankRace';
import styles from './stockTable.module.css';

export type PreviewStock = { ticker: string; name: string; pbr: number | null; roe: number | null };

export type PreviewMarket = {
    country: 'KR' | 'US';
    label: string;
    stocks: PreviewStock[];
    total: number | null;
    moves: ReadonlyMap<string, RankMove>;
    leaving: ReadonlySet<string> | null;
};

type OpenStock = (country: PreviewMarket['country'], stock: PreviewStock) => void;

const figure = (value: number | null, digits: number, unit = '') => value === null ? '—' : `${value.toFixed(digits)}${unit}`;

export function StockTable({ t, market: { country, stocks, moves, leaving }, onOpen }: { t: BuildTranslate; market: PreviewMarket; onOpen: OpenStock }) {
    return <div className={styles.table}>
        <p aria-hidden="true" className={styles.head}><span>{t('stockRank')}</span><span>{t('stockName')}</span><span>PBR</span><span>ROE</span></p>
        <ol>{stocks.map((stock, index) => {
            const out = leaving?.has(stock.ticker);
            const move = leaving ? undefined : moves.get(stock.ticker);
            return <li key={stock.ticker} data-out={out || undefined}>
                <button type="button" onClick={() => onOpen(country, stock)}>
                    <span>{index + 1}</span>
                    <span className={styles.name}>
                        <strong>{stock.name}</strong>
                        {out && <em data-leaving>{t('stockLeaving')}</em>}
                        {move !== undefined && <em data-rise={move === 'new' || move > 0 || undefined}>{move === 'new' ? t('raceNew') : move > 0 ? `▲${move}` : `▼${-move}`}</em>}
                    </span>
                    <span><span className="sr-only">PBR </span>{figure(stock.pbr, 2)}</span>
                    <span><span className="sr-only">ROE </span>{figure(stock.roe, 1, '%')}</span>
                </button>
            </li>;
        })}</ol>
    </div>;
}

export function LiveStocks({ t, markets, size, disabled, onOpen, onShowAll }: {
    t: BuildTranslate;
    markets: PreviewMarket[];
    size: number;
    disabled: boolean;
    onOpen: OpenStock;
    onShowAll: (country: PreviewMarket['country']) => void;
}) {
    const locale = useLocale();
    const [chosen, setChosen] = useState(markets[0].country);
    const market = markets.find(item => item.country === chosen) ?? markets[0];
    const top = { ...market, stocks: market.stocks.slice(0, size) };
    const count = top.stocks.length;
    const leaving = top.stocks.filter(stock => market.leaving?.has(stock.ticker)).length;
    return <section className={styles.live} aria-labelledby="live-stocks-title">
        <header>
            {markets.length > 1 && <div role="group" aria-label={t('stockMarket')} className={styles.markets}>
                {markets.map(item => <button key={item.country} type="button" aria-pressed={item === market} onClick={() => setChosen(item.country)}>{item.label}</button>)}
            </div>}
            <h3 id="live-stocks-title" aria-live="polite">{!market.leaving || !count ? t('liveTop', { count: count || size }) : t('liveLeaving', { count, leaving })}</h3>
            <button type="button" disabled={disabled || !market.total} onClick={() => onShowAll(market.country)}>
                {t('liveAll', { count: market.total === null ? '—' : market.total.toLocaleString(locale) })}
            </button>
        </header>
        <div className={styles.liveBody}>
            {count > 0 ? <StockTable t={t} market={top} onOpen={onOpen} />
                : market.total === 0 && <p className={styles.empty}>{t('previewEmpty')}</p>}
        </div>
    </section>;
}

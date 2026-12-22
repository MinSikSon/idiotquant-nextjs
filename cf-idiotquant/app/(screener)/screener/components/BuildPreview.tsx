'use client';

import { useState } from 'react';
import { useLocale } from 'next-intl';
import type { BuildTranslate } from '../buildWords';
import type { RankStep } from '../discovery';
import { RankRace } from './RankRace';
import styles from '../screener.module.css';

export type PreviewStock = { ticker: string; name: string; score: number | null; reasons: { label: string; text: string }[] };

export type PreviewMarket = { country: 'KR' | 'US'; label: string; stocks: PreviewStock[]; total: number | null };

export function BuildRanking({ t, market, race, fill, onOpen }: {
    t: BuildTranslate;
    market: PreviewMarket;
    race: RankStep[] | null;
    fill?: boolean;
    onOpen: (country: PreviewMarket['country'], stock: PreviewStock) => void;
}) {
    const [tab, setTab] = useState<'race' | 'list'>('race');
    return <>
        {race && <div role="tablist" className={styles.previewTabs}>
            {(['race', 'list'] as const).map(id => <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>
                {t(id === 'race' ? 'raceTab' : 'listTab')}
            </button>)}
        </div>}
        {race && tab === 'race'
            ? <div className={styles.previewRace}><RankRace t={t} steps={race} fill={fill} size={Math.max(...race.map(step => step.stocks.length))} /></div>
            : market.stocks.length > 0 && <ol className={styles.previewList}>
                {market.stocks.map((stock, index) => <li key={stock.ticker}>
                    <button type="button" onClick={() => onOpen(market.country, stock)}>
                        <b className="tabular-nums">{index + 1}</b>
                        <strong>{stock.name}</strong>
                        {stock.score !== null && <em className="tabular-nums">{t('previewScore', { score: stock.score })}</em>}
                        {stock.reasons.length > 0 && <small>{stock.reasons.map(reason => `${reason.label} ${reason.text}`).join(' · ')}</small>}
                    </button>
                </li>)}
            </ol>}
    </>;
}

export function BuildPreview({ t, markets, race, onOpen, onShowAll, disabled }: {
    t: BuildTranslate;
    markets: PreviewMarket[];
    race: RankStep[] | null;
    onOpen: (country: PreviewMarket['country'], stock: PreviewStock) => void;
    onShowAll: (country: PreviewMarket['country']) => void;
    disabled: boolean;
}) {
    const locale = useLocale();
    const shown = (total: number | null) => total === null ? '—' : total.toLocaleString(locale);
    const [single] = markets;
    return <aside aria-labelledby="build-preview-title" className={styles.discoveryPreview}>
        <h2 id="build-preview-title">{t('previewTitle')}<small>{t('previewHint')}</small></h2>
        <div className={styles.previewCard} aria-live="polite">
            {markets.length === 1 ? <>
                <p className={styles.previewCount}>{t('count')}<b className="tabular-nums">{shown(single.total)}</b></p>
                {single.total === 0 && <p className={styles.previewEmpty}>{t('previewEmpty')}</p>}
                <BuildRanking t={t} market={single} race={race} fill onOpen={onOpen} />
                {!!single.total && <button type="button" className="service-button mt-3 min-h-11 w-full px-4 text-sm font-semibold" disabled={disabled} onClick={() => onShowAll(single.country)}>
                    {t('previewAll', { count: shown(single.total) })}
                </button>}
            </> : <>
                {markets.map(market => <section key={market.country} className={styles.previewMarket}>
                    <h3>{market.stocks.length ? t('previewTop', { market: market.label, count: market.stocks.length }) : market.label}<span className="tabular-nums">{t('previewMarketTotal', { count: shown(market.total) })}</span></h3>
                    {market.total === 0 && <p className={styles.previewEmpty}>{t('previewEmpty')}</p>}
                    <BuildRanking t={t} market={market} race={null} onOpen={onOpen} />
                </section>)}
                <div className={styles.previewMarketActions}>
                    {markets.map(market => <button key={market.country} type="button" className="service-button min-h-11 px-3 text-sm font-semibold"
                        disabled={disabled || !market.total} onClick={() => onShowAll(market.country)}>
                        {t('previewMarketAll', { market: market.label })}
                    </button>)}
                </div>
            </>}
        </div>
    </aside>;
}

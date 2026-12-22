'use client';

import { X } from 'lucide-react';
import type { BuildTranslate } from '../buildWords';
import type { RankStep } from '../discovery';
import { raceHeadline } from '../rankRace';
import { BuildRanking, type PreviewMarket, type PreviewStock } from './BuildPreview';
import styles from './build.module.css';

export type Ranking = {
    market: PreviewMarket;
    race: RankStep[] | null;
    onOpen: (country: PreviewMarket['country'], stock: PreviewStock) => void;
};

const LEADERS_SHOWN = 3;

export function RaceTicker({ t, ranking: { market, race }, onOpen }: { t: BuildTranslate; ranking: Ranking; onOpen: () => void }) {
    const { riser, fresh } = race ? raceHeadline(race) : {};
    const leaders = market.stocks.slice(0, LEADERS_SHOWN);
    return <button type="button" aria-haspopup="dialog" className={styles.raceTicker} data-race-ticker onClick={onOpen}>
        <span key={[riser?.ticker, riser?.shift, fresh?.ticker].join()} className={styles.raceTickerText}>
            {riser && <span><b>{riser.name}</b><small>{t('raceShift', { from: riser.from, to: riser.to })}</small><i>▲{riser.shift}</i></span>}
            {fresh && <span><i>{t('raceNew')}</i><span>{fresh.name}</span></span>}
            {!riser && !fresh && (race ? <span>{t('raceSame')}</span>
                : leaders.map((stock, index) => <span key={stock.ticker}><i>{index + 1}</i><span>{stock.name}</span></span>))}
        </span>
        <em>{t(race ? 'raceTab' : 'listTab')}</em>
    </button>;
}

export function RaceSheet({ t, ranking: { market, race, onOpen }, onClose }: { t: BuildTranslate; ranking: Ranking; onClose: () => void }) {
    return <>
        <div className={styles.dim} onClick={onClose} aria-hidden="true" />
        <div role="dialog" aria-modal="true" aria-labelledby="race-sheet-title" className={`${styles.sheet} ${styles.raceSheet}`}
            onKeyDown={event => { if (event.key === 'Escape') onClose(); }}>
            <div className={styles.sheetHead}>
                <h3 id="race-sheet-title">{t('previewTitle')}</h3>
                <span>{market.label}</span>
                <button type="button" autoFocus aria-label={t('close')} className={styles.close} onClick={onClose}><X size={18} aria-hidden="true" /></button>
            </div>
            <BuildRanking t={t} market={market} race={race} onOpen={onOpen} />
        </div>
    </>;
}

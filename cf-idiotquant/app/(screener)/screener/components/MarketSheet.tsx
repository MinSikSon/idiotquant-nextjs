'use client';

import { useLocale } from 'next-intl';
import type { BuildTranslate } from '../buildWords';
import type { MarketView } from '../savedBuild';
import { ToolSheet } from './ToolSheet';
import styles from './toolSheet.module.css';

export type MarketOption = { view: MarketView; label: string; total: number | null; hint: string };

export function MarketSheet({ t, value, options, onPick, onClose }: {
    t: BuildTranslate;
    value: MarketView;
    options: MarketOption[];
    onPick: (view: MarketView) => void;
    onClose: () => void;
}) {
    const locale = useLocale();
    return <ToolSheet title={t('pickMarket')} closeLabel={t('close')} anchor='[data-tool="market"]' onClose={onClose}>
        <ul className={styles.markets}>
            {options.map(({ view, label, total, hint }) => <li key={view}>
                <button type="button" aria-pressed={view === value} onClick={() => { onPick(view); onClose(); }}>
                    <b>{label}</b>
                    <span className="tabular-nums">{total === null ? '—' : t('marketTotal', { count: total.toLocaleString(locale) })}</span>
                    <small>{hint}</small>
                </button>
            </li>)}
        </ul>
    </ToolSheet>;
}

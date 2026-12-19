'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import { canTakeKeystone, withKeystone, type DiscoveryRecipe } from '../discovery';
import type { BuildTranslate } from '../buildWords';
import styles from './build.module.css';

export type RankShift = { row: Record<string, any>; was: number | null }[];

export function KeystoneSlot({ t, recipe, onChange, rankShiftFor }: {
    t: BuildTranslate;
    recipe: DiscoveryRecipe;
    onChange: (recipe: DiscoveryRecipe) => void;
    rankShiftFor?: (to: DiscoveryRecipe) => RankShift;
}) {
    const [open, setOpen] = useState(false);
    const taken = recipe.keystone === 'contrarian';
    const blocked = !taken && !canTakeKeystone(recipe);
    const shift = open && !taken && !blocked ? rankShiftFor?.(withKeystone(recipe, 'contrarian')) : undefined;
    const choose = (next: DiscoveryRecipe) => { onChange(next); setOpen(false); };

    return <>
        <button type="button" className={styles.keystoneSlot} data-on={taken || undefined} aria-haspopup="dialog" onClick={() => setOpen(true)}>
            <i aria-hidden="true" />
            <span>{taken ? t('contrarianName') : t('keystoneChoose')}</span>
            <small>{taken ? t('contrarianShort') : t('keystoneHint')}</small>
        </button>
        {open && <>
            <div className={styles.dim} onClick={() => setOpen(false)} aria-hidden="true" />
            <div role="dialog" aria-modal="true" aria-labelledby="keystone-title" className={styles.sheet}>
                <div className={styles.sheetHead}>
                    <h3 id="keystone-title">{t('contrarianName')}</h3>
                    <span>{t('keystoneTitle')}</span>
                    <button type="button" aria-label={t('close')} className={styles.close} onClick={() => setOpen(false)}><X size={18} aria-hidden="true" /></button>
                </div>
                <p className={styles.desc}>{t('contrarianQuote')}</p>
                <ul className={styles.keystoneTrade}>
                    <li data-gain>{t('contrarianGain')}</li>
                    <li data-cost>{t('contrarianCost')}</li>
                </ul>
                {blocked && <p role="status" className={styles.lastPointWarning}>{t('keystoneBlocked')}</p>}
                {shift && shift.length > 0 && <ol className={styles.keystoneRanks} aria-label={t('keystoneRanks')}>
                    {shift.map(({ row, was }, index) => <li key={row.ticker}>
                        <span>{index + 1} {row.name}</span>
                        <b data-move={was === null ? 'new' : was > index + 1 ? 'up' : was < index + 1 ? 'down' : 'same'}>
                            {was === null ? t('keystoneNew') : was > index + 1 ? `▲ ${was - index - 1}` : was < index + 1 ? `▼ ${index + 1 - was}` : '—'}
                        </b>
                    </li>)}
                </ol>}
                <div className={styles.sheetActions}>
                    {taken
                        ? <button type="button" className="service-button min-h-12 flex-1 px-5 text-base font-semibold" onClick={() => choose(withKeystone(recipe, undefined))}>{t('keystoneRemove')}</button>
                        : <button type="button" className="service-button min-h-12 flex-1 bg-brand px-5 text-base font-semibold text-brand-on" disabled={blocked}
                            onClick={() => choose(withKeystone(recipe, 'contrarian'))}>{t('keystoneTake')}</button>}
                </div>
            </div>
        </>}
    </>;
}

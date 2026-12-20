'use client';

import { X } from 'lucide-react';
import { keystoneCost, keystoneState, takeKeystone, type DiscoveryRecipe, type KeystoneId } from '../discovery';
import type { BuildTranslate } from '../buildWords';
import styles from './build.module.css';

export type RankShift = { row: Record<string, any>; was: number | null }[];

const STATUS_KEYS = { taken: 'keystoneTaken', other: 'keystoneOther', locked: 'keystoneLocked', unreachable: 'keystoneUnreachable', points: 'keystonePoints' } as const;

export function KeystoneSlot({ t, recipe, country, points, disabled, open, onOpen, onChange, rankShiftFor }: {
    t: BuildTranslate;
    recipe: DiscoveryRecipe;
    country: 'KR' | 'US';
    points: number;
    disabled: boolean;
    open: KeystoneId | null;
    onOpen: (id: KeystoneId | null) => void;
    onChange: (recipe: DiscoveryRecipe) => void;
    rankShiftFor?: (to: DiscoveryRecipe) => RankShift;
}) {
    const name = (id: KeystoneId) => t(`keystones.${id}.name`);
    const state = open && keystoneState(recipe, open, points, country);
    const cost = open && keystoneCost(recipe, open, country);
    const shift = open && (state === 'ready' || state === 'points') ? rankShiftFor?.(takeKeystone(recipe, open, Infinity, country)) : undefined;
    const close = () => onOpen(null);

    return <>
        {recipe.keystone && <button type="button" className={styles.keystoneSlot} data-on aria-haspopup="dialog" onClick={() => onOpen(recipe.keystone!)}>
            <i aria-hidden="true" />
            <span>{name(recipe.keystone)}</span>
            <small>{t(`keystones.${recipe.keystone}.short`)}</small>
        </button>}
        {open && <>
            <div className={styles.dim} onClick={close} aria-hidden="true" />
            <div role="dialog" aria-modal="true" aria-labelledby="keystone-title" className={styles.sheet}>
                <div className={styles.sheetHead}>
                    <h3 id="keystone-title">{name(open)}</h3>
                    <span>{t('keystoneTitle')}</span>
                    <button type="button" aria-label={t('close')} className={styles.close} onClick={close}><X size={18} aria-hidden="true" /></button>
                </div>
                <p className={styles.desc}>{t(`keystones.${open}.quote`)}</p>
                <ul className={styles.keystoneTrade}>
                    <li data-gain>{t(`keystones.${open}.gain`)}</li>
                    <li data-cost>{t(`keystones.${open}.cost`)}</li>
                </ul>
                {cost ? <p className={styles.keystonePrice}>{t('keystoneCost', { points: cost })}</p> : null}
                {shift && shift.length > 0 && <ol className={styles.keystoneRanks} aria-label={t('keystoneRanks')}>
                    {shift.map(({ row, was }, index) => <li key={row.ticker}>
                        <span>{index + 1} {row.name}</span>
                        <b data-move={was === null ? 'new' : was > index + 1 ? 'up' : was < index + 1 ? 'down' : 'same'}>
                            {was === null ? t('keystoneNew') : was > index + 1 ? `▲ ${was - index - 1}` : was < index + 1 ? `▼ ${index + 1 - was}` : '—'}
                        </b>
                    </li>)}
                </ol>}
                {state === 'ready'
                    ? <div className={styles.sheetActions}>
                        <button type="button" className="service-button min-h-12 flex-1 bg-brand px-5 text-base font-semibold text-brand-on" disabled={disabled}
                            onClick={() => { onChange(takeKeystone(recipe, open, points, country)); close(); }}>{t('keystoneTake', { points: cost ?? 0 })}</button>
                    </div>
                    : state && <p role="status" className={styles.lastPointWarning}>
                        {t(STATUS_KEYS[state], { name: recipe.keystone ? name(recipe.keystone) : '', points: cost ?? 0 })}
                    </p>}
            </div>
        </>}
    </>;
}

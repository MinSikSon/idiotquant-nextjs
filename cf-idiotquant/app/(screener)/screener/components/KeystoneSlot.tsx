'use client';

import { X } from 'lucide-react';
import { keystoneCost, keystoneState, takeKeystone, type DiscoveryRecipe, type KeystoneId, type RankStep } from '../discovery';
import type { BuildTranslate } from '../buildWords';
import { RankRace } from './RankRace';
import styles from './build.module.css';

export const KEYSTONE_RACE_SIZE = 5;

const STATUS_KEYS = { taken: 'keystoneTaken', other: 'keystoneOther', locked: 'keystoneLocked', unreachable: 'keystoneUnreachable', points: 'keystonePoints' } as const;

export function KeystoneSlot({ t, recipe, country, points, disabled, open, onOpen, onChange, raceFor }: {
    t: BuildTranslate;
    recipe: DiscoveryRecipe;
    country: 'KR' | 'US';
    points: number;
    disabled: boolean;
    open: KeystoneId | null;
    onOpen: (id: KeystoneId | null) => void;
    onChange: (recipe: DiscoveryRecipe) => void;
    raceFor?: (to: DiscoveryRecipe) => RankStep[];
}) {
    const name = (id: KeystoneId) => t(`keystones.${id}.name`);
    const state = open && keystoneState(recipe, open, points, country);
    const cost = open && keystoneCost(recipe, open, country);
    const race = open && (state === 'ready' || state === 'points') ? raceFor?.(takeKeystone(recipe, open, Infinity, country)) : undefined;
    const close = () => onOpen(null);

    return <>
        {open && <>
            <div className={styles.dim} onClick={close} aria-hidden="true" />
            <div role="dialog" aria-modal="true" aria-labelledby="keystone-title" className={styles.sheet}>
                <div className={styles.sheetHead}>
                    <h3 id="keystone-title">{name(open)}</h3>
                    <button type="button" aria-label={t('close')} className={styles.close} onClick={close}><X size={18} aria-hidden="true" /></button>
                </div>
                <p className={styles.desc}>{t(`keystones.${open}.quote`)}</p>
                <ul className={styles.keystoneTrade}>
                    <li data-gain>{t(`keystones.${open}.gain`)}</li>
                    <li data-cost>{t(`keystones.${open}.cost`)}</li>
                </ul>
                {race && race.at(-1)!.stocks.length > 0 && <div className={styles.keystoneRace}><RankRace t={t} steps={race} size={KEYSTONE_RACE_SIZE} preview /></div>}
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

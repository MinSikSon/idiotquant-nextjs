'use client';

import { keystoneCost, keystoneState, takeKeystone, type DiscoveryRecipe, type KeystoneId, type RankStep } from '../discovery';
import type { BuildTranslate } from '../buildWords';
import { keystoneLand } from '../land/grid';
import { LandCards, type LandCard } from './LandCards';
import { RankRace } from './RankRace';
import { ToolSheet } from './ToolSheet';
import styles from './toolSheet.module.css';

export const KEYSTONE_RACE_SIZE = 5;

export const KEYSTONE_STATUS = { taken: 'keystoneTaken', other: 'keystoneOther', locked: 'keystoneLocked', unreachable: 'keystoneUnreachable', points: 'keystonePoints' } as const;

export function KeystoneSlot({ t, recipe, country, points, disabled, open, onOpen, onChange, raceFor, blocking, onReset }: {
    t: BuildTranslate;
    recipe: DiscoveryRecipe;
    country: 'KR' | 'US';
    points: number;
    disabled: boolean;
    open: KeystoneId | null;
    onOpen: (id: KeystoneId | null) => void;
    onChange: (recipe: DiscoveryRecipe) => void;
    raceFor?: (to: DiscoveryRecipe) => RankStep[];
    blocking: (id: KeystoneId) => LandCard[];
    onReset?: () => void;
}) {
    if (!open) return null;
    const name = (id: KeystoneId) => t(`keystones.${id}.name`);
    const state = keystoneState(recipe, open, points, country);
    const cost = keystoneCost(recipe, open, country);
    const race = state === 'ready' || state === 'points' ? raceFor?.(takeKeystone(recipe, open, Infinity, country)) : undefined;
    const lands = state === 'locked' ? blocking(open) : [];
    const close = () => onOpen(null);

    return <ToolSheet title={name(open)} closeLabel={t('close')} anchor={`[data-land="${keystoneLand(open)}"]`} onClose={close}>
        <p className={styles.quiet}>{t(`keystones.${open}.quote`)}</p>
        <ul className={styles.effects}>
            <li data-gain>{t(`keystones.${open}.gain`)}</li>
            <li data-cost>{t(`keystones.${open}.cost`)}</li>
        </ul>
        {race && race.at(-1)!.stocks.length > 0 && <RankRace t={t} steps={race} size={KEYSTONE_RACE_SIZE} preview />}
        {lands.length > 0 && <>
            <p className={styles.caption}>{t('keystoneBlocking', { count: lands.length })}</p>
            <LandCards lands={lands} />
        </>}
        {state === 'ready' && !onReset && <p className={styles.quiet}>{t('keystoneFinal')}</p>}
        {state === 'ready'
            ? <div className={styles.actions}>
                <button type="button" className="service-button bg-brand text-brand-on" disabled={disabled}
                    onClick={() => { onChange(takeKeystone(recipe, open, points, country)); close(); }}>{t('keystoneTake', { points: cost ?? 0 })}</button>
            </div>
            : <p role="status">{t(KEYSTONE_STATUS[state], { name: recipe.keystone ? name(recipe.keystone) : '', points: cost ?? 0 })}</p>}
        {state === 'locked' && onReset && <div className={styles.actions}>
            <button type="button" className="service-button" onClick={() => { close(); onReset(); }}>{t('keystoneReset')}</button>
        </div>}
    </ToolSheet>;
}

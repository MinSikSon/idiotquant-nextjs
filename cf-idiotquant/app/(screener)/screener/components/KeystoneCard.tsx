'use client';

import { Check, Lock, Undo2 } from 'lucide-react';
import type { ConditionId } from '../build';
import type { BuildTranslate } from '../buildWords';
import { KEYSTONES, keystoneCost, keystoneState, takeKeystone, type DiscoveryRecipe, type KeystoneId } from '../discovery';
import { keystoneLand, type LandId } from '../land/grid';
import { landImage } from '../land/images';
import { starNodeId } from '../starBuild';
import { KEYSTONE_STATUS } from './KeystoneSlot';
import { LandTile } from './LandTile';
import { SheetHead } from './SheetHead';
import styles from './landCard.module.css';
import special from './keystoneCard.module.css';

const Cross = () => <svg viewBox="0 0 9 9" shapeRendering="crispEdges" aria-hidden="true">
    <path d="M0 0h3v1h1v1h1v-1h1v-1h3v3h-1v1h-1v1h1v1h1v3h-3v-1h-1v-1h-1v1h-1v1h-3v-3h1v-1h1v-1h-1v-1h-1z" fill="#fff" />
    <path d="M1.5 1.5l6 6m0-6l-6 6" stroke="#d81e2c" strokeWidth="1.8" />
</svg>;

export function KeystoneCard({ t, id, recipe, country, points, disabled, ownedLand, onChange, onClose, onReset }: {
    t: BuildTranslate;
    id: KeystoneId;
    recipe: DiscoveryRecipe;
    country: 'KR' | 'US';
    points: number;
    disabled: boolean;
    ownedLand: (id: ConditionId) => LandId | undefined;
    onChange: (recipe: DiscoveryRecipe) => void;
    onClose: () => void;
    onReset?: () => void;
}) {
    const state = keystoneState(recipe, id, points, country), cost = keystoneCost(recipe, id, country) ?? 0;
    const { boost, locks } = KEYSTONES[id], other = state === 'other' && recipe.keystone;
    const shortName = (condition: ConditionId) => t(`keystoneLands.${condition}`);
    const losses = other
        ? [{ land: keystoneLand(other), name: t(`keystones.${other}.name`), isOwned: true }]
        : locks.map(condition => ({ land: ownedLand(condition) ?? starNodeId(condition, 1)!, name: shortName(condition), isOwned: !!ownedLand(condition) }));
    const status = state !== 'ready' && t(KEYSTONE_STATUS[state], { name: other ? t(`keystones.${other}.name`) : '', points: cost });

    return <div className={`${styles.card} ${special.card}`}>
        <SheetHead closeLabel={t('close')} onClose={onClose} />
        <LandTile land={keystoneLand(id)} className={styles.tile} />
        <h3 id="land-title" className={special.name}>{t(`keystones.${id}.name`)}</h3>
        <div className={special.words}>
            <p className="sr-only">{t(`keystones.${id}.gain`)}. {t(`keystones.${id}.cost`)}. {status}</p>
            <p className={special.gain} aria-hidden="true"><img alt="" src={landImage(starNodeId(boost, 1)!)} />{shortName(boost)} <b>{t(`keystones.${id}.boost`)}</b></p>
            <ul className={special.losses} aria-hidden="true">{losses.map(({ land, name, isOwned }) =>
                <li key={land} data-owned={isOwned || undefined}><img alt="" src={landImage(land)} /><Cross /><span>{name}</span></li>)}</ul>
        </div>
        {state === 'ready' || state === 'points'
            ? <button type="button" disabled={state === 'points' || disabled} className={styles.take} onClick={() => { onChange(takeKeystone(recipe, id, points, country)); onClose(); }}>{t('land.grab', { cost })}</button>
            : state === 'locked' && onReset
                ? <button type="button" aria-label={t('keystoneReset')} className={special.mark} onClick={() => { onClose(); onReset(); }}><Undo2 size={24} aria-hidden="true" /></button>
                : <span className={special.mark} aria-hidden="true">{state === 'taken' ? <Check size={26} strokeWidth={3} /> : <Lock size={24} strokeWidth={2.5} />}</span>}
    </div>;
}

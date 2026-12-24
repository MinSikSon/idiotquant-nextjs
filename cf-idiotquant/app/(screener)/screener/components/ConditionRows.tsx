'use client';

import type { ConditionId } from '../build';
import type { BuildTranslate } from '../buildWords';
import type { LandId } from '../land/grid';
import { landImage } from '../land/images';
import styles from './land.module.css';

export type ConditionRow = { land: LandId; condition: ConditionId; name: string; on: boolean; limit: number | null };

export function ConditionRows({ t, rows, onPick, onSwitch }: {
    t: BuildTranslate;
    rows: ConditionRow[];
    onPick: (land: LandId) => void;
    onSwitch: (condition: ConditionId, on: boolean) => void;
}) {
    return <ul className={styles.townRows}>{rows.map(({ land, condition, name, on, limit }) => <li key={land} data-off={!on || undefined}>
        <button type="button" onClick={() => onPick(land)}><img alt="" src={landImage(land)} /><span>{name}
            {limit !== null && <small className="tabular-nums">{t(on ? 'castle.limits' : 'castle.wouldLimit', { count: limit })}</small>}</span></button>
        <button type="button" role="switch" aria-checked={on} aria-label={t('castle.use', { name })} onClick={() => onSwitch(condition, !on)} />
    </li>)}</ul>;
}

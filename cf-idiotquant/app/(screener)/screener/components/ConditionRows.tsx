'use client';

import type { ConditionId } from '../build';
import type { BuildTranslate } from '../buildWords';
import type { LandId } from '../land/grid';
import { landImage } from '../land/images';
import { useHydrated } from './useHydrated';
import styles from './land.module.css';

export type ConditionRow = { land: LandId; condition: ConditionId; name: string; applied: number; values: string[]; limit: number | null };

export function ConditionRows({ t, rows, onPick, onApply }: {
    t: BuildTranslate;
    rows: ConditionRow[];
    onPick: (land: LandId) => void;
    onApply: (condition: ConditionId, level: number) => void;
}) {
    const hydrated = useHydrated();
    return <ul className={styles.townRows}>{rows.map(({ land, condition, name, applied, values, limit }) => <li key={land} data-off={!applied || undefined}>
        <button type="button" onClick={() => onPick(land)}><img alt="" src={hydrated ? landImage(land) : undefined} /><span>{name}
            {limit !== null && <small className="tabular-nums">{t(applied ? 'castle.limits' : 'castle.wouldLimit', { count: limit })}</small>}</span></button>
        <button type="button" role="switch" aria-checked={applied > 0} aria-label={t('castle.use', { name })} onClick={() => onApply(condition, applied ? 0 : values.length)} />
        {values.length > 1 && <div role="group" aria-label={t('castle.value', { name })} className={styles.values}>
            {values.map((value, index) => <button key={value} type="button" aria-pressed={applied === index + 1} onClick={() => onApply(condition, index + 1)}>{value}</button>)}
        </div>}
    </li>)}</ul>;
}

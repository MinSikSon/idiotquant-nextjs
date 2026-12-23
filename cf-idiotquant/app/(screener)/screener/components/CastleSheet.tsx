'use client';

import { useEffect, useRef } from 'react';
import type { ConditionId } from '../build';
import type { BuildTranslate } from '../buildWords';
import { landImage } from '../land/images';
import { SCENE_HEIGHT, SCENE_SLOTS, SCENE_WIDTH, drawTown, townGround } from '../land/town';
import type { LandId } from '../land/grid';
import { WoodSheet } from './WoodSheet';
import styles from './land.module.css';

const RISE_DELAY_MS = 260;
const RISE_STEP_MS = 90;
const RISE_MS = 260;

export type CastleRow = { land: LandId; condition: ConditionId; name: string; on: boolean; limit: number | null };

export function CastleSheet({ t, title, count, rows, applyLabel, applyDisabled, onApply, onPick, onSwitch, onClose }: {
    t: BuildTranslate;
    title: string;
    count: string | null;
    rows: CastleRow[];
    applyLabel: string;
    applyDisabled: boolean;
    onApply: () => void;
    onPick: (land: LandId) => void;
    onSwitch: (condition: ConditionId, on: boolean) => void;
    onClose: () => void;
}) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const standing = rows.slice(0, SCENE_SLOTS.length);
    const lands = standing.map(row => row.land).join();
    useEffect(() => {
        const buildings = lands ? lands.split(',') as LandId[] : [];
        const context = canvas.current!.getContext('2d')!, image = context.createImageData(SCENE_WIDTH, SCENE_HEIGHT), ground = townGround();
        const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        let started = 0;
        const draw = (now: number) => {
            started ||= now;
            const passed = still ? Infinity : now - started;
            const risen = (index: number) => Math.min(1, Math.max(0, (passed - RISE_DELAY_MS - index * RISE_STEP_MS) / RISE_MS));
            drawTown(image, ground, buildings, risen);
            context.putImageData(image, 0, 0);
            if (buildings.length && risen(buildings.length - 1) < 1) frame = requestAnimationFrame(draw);
        };
        let frame = requestAnimationFrame(draw);
        return () => cancelAnimationFrame(frame);
    }, [lands]);

    return <WoodSheet label={t('land.castle')} closeLabel={t('close')} onClose={onClose}
        footer={rows.length > 0 && <button type="button" className="service-button min-h-12 w-full bg-brand px-5 text-base font-semibold text-brand-on" disabled={applyDisabled} onClick={onApply}>{applyLabel}</button>}>
        <p className={styles.townName}><strong>{title}</strong>{count}</p>
        <div className={styles.town}>
            <canvas ref={canvas} aria-hidden="true" width={SCENE_WIDTH} height={SCENE_HEIGHT} />
            {standing.map(({ land, name }, index) => <button key={land} type="button" aria-label={t('castle.building', { name })} onClick={() => onPick(land)}
                style={{ left: `${(SCENE_SLOTS[index].x - 16) / SCENE_WIDTH * 100}%`, top: `${(SCENE_SLOTS[index].y - 28) / SCENE_HEIGHT * 100}%` }} />)}
        </div>
        {rows.length ? <>
            <p className={styles.townHead}>{t('castle.conditions', { count: rows.length })}<span>{t('castle.used', { count: rows.filter(row => row.on).length })}</span></p>
            <ul className={styles.townRows}>{rows.map(({ land, condition, name, on, limit }) => <li key={land} data-off={!on || undefined}>
                <button type="button" onClick={() => onPick(land)}><img alt="" src={landImage(land)} /><span>{name}
                    {limit !== null && <small className="tabular-nums">{t(on ? 'castle.limits' : 'castle.wouldLimit', { count: limit })}</small>}</span></button>
                <button type="button" role="switch" aria-checked={on} aria-label={t('castle.use', { name })} onClick={() => onSwitch(condition, !on)} />
            </li>)}</ul>
        </> : <p className={styles.townEmpty}>{t('castle.empty')}</p>}
    </WoodSheet>;
}

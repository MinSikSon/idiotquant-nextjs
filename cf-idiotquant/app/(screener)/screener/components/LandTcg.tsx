'use client';

import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { useLocale } from 'next-intl';
import type { CollectionStrategy } from '../discovery';
import type { BuildTranslate } from '../buildWords';
import type { LandId } from '../land/grid';
import type { GrowthStage } from '../land/realm';
import { relicImage } from '../land/images';
import type { CountChange } from './DiscoveryEditor';
import { LandTile } from './LandTile';
import { SheetHead } from './SheetHead';
import styles from './landTcg.module.css';

const LIFT_MS = 520;

export type LandRelic = { id: CollectionStrategy; text: string };

export function LandTcg({ t, land, stage, name, level, changes, notes, relics, desc, children, plan, take, liftFrom, onClose }: {
    t: BuildTranslate;
    land: LandId;
    stage: GrowthStage;
    name: string;
    level?: string;
    changes: CountChange[];
    notes: string[];
    relics: LandRelic[];
    desc?: string;
    children?: ReactNode;
    plan?: { isOn: boolean; toggle: () => void };
    take?: { label: string; isDisabled: boolean; run: () => void };
    liftFrom: () => DOMRect;
    onClose: () => void;
}) {
    const locale = useLocale();
    const dialog = useRef<HTMLDivElement>(null);
    const tile = useRef<HTMLDivElement>(null);
    const lift = useRef(liftFrom);
    useLayoutEffect(() => {
        dialog.current!.focus({ preventScroll: true });
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const from = lift.current(), to = tile.current!.getBoundingClientRect();
        const x = from.left + from.width / 2 - to.left - to.width / 2, y = from.top + from.height / 2 - to.top - to.height / 2, scale = from.height / to.height;
        const motion = tile.current!.animate([
            { transform: `translate(${x}px, ${y}px) scale(${scale})`, easing: 'cubic-bezier(.2, .7, .3, 1)' },
            { transform: 'translateY(-14px) scale(1.1)', offset: .7, easing: 'ease-in' },
            { transform: 'none' },
        ], LIFT_MS);
        return () => motion.cancel();
    }, []);

    return <div className={styles.veil} onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
        <div ref={dialog} role="dialog" aria-labelledby="land-card-title" tabIndex={-1} className={styles.holder}>
            <SheetHead closeLabel={t('close')} onClose={onClose} />
            <article className={styles.card}>
                <div className={styles.face} aria-hidden="true" />
                <div className={styles.art}>
                    {level && <p className={`tabular-nums ${styles.level}`}>{level}</p>}
                    <div ref={tile} className={styles.tile}><LandTile land={land} stage={stage} /></div>
                </div>
                <h3 id="land-card-title" className={styles.name}>{name}</h3>
                <div className={styles.text}>
                    {desc && <p>{desc}</p>}
                    {notes.length > 0 && <p className={styles.notes}>{notes.join(' · ')}</p>}
                    {relics.map(({ id, text }) => <p key={id} className={styles.relic}><img alt="" src={relicImage(id)} />{text}</p>)}
                </div>
                {children || changes.length > 0 ? <div className={`tabular-nums ${styles.stats}`}>
                    {changes.map(({ label, before, after }) => <span key={label}>{label} {before.toLocaleString(locale)} → <b>{after.toLocaleString(locale)}</b> {t('land.stocks')}</span>)}
                    {children}
                </div> : null}
            </article>
            {(plan || take) && <div className={styles.actions}>
                {plan && <button type="button" aria-pressed={plan.isOn} onClick={plan.toggle}>{t('land.plan')}</button>}
                {take && <button type="button" disabled={take.isDisabled} className={styles.take} onClick={take.run}>{take.label}</button>}
            </div>}
        </div>
    </div>;
}

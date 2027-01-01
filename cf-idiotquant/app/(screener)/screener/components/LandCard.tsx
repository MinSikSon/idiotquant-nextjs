'use client';

import { useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { useLocale } from 'next-intl';
import { ChevronUp } from 'lucide-react';
import type { BuildTranslate } from '../buildWords';
import type { LandId } from '../land/grid';
import type { CountChange } from './DiscoveryEditor';
import type { GrowthStage } from '../land/realm';
import { LandTcg, type LandRelic } from './LandTcg';
import { LandTile } from './LandTile';
import { SheetHead } from './SheetHead';
import styles from './landCard.module.css';

export function LandCard({ t, land, stage, name, shortName, level, changes, notes, relics, desc, children, plan, take, onClose }: {
    t: BuildTranslate;
    land: LandId;
    stage: GrowthStage;
    name: string;
    shortName: string;
    level?: string;
    changes: CountChange[];
    notes: string[];
    relics: LandRelic[];
    desc?: string;
    children?: ReactNode;
    plan?: { isOn: boolean; toggle: () => void };
    take?: { label: string; isDisabled: boolean; run: () => void };
    onClose: () => void;
}) {
    const locale = useLocale();
    const [isOpen, setOpen] = useState(false);
    const summary = useRef<HTMLDivElement>(null);
    const title = useRef<HTMLButtonElement>(null);
    const words = [...relics.map(relic => relic.text), ...notes];
    return <>
        <div ref={summary} className={`${styles.card} ${styles.summary}`} data-lifted={isOpen || undefined} onClick={event => { if (!(event.target as Element).closest('button')) setOpen(true); }}>
            <SheetHead closeLabel={t('close')} onClose={onClose} />
            <LandTile land={land} stage={stage} className={styles.tile} />
            <div className={styles.words}>
                <h3 id="land-title"><button ref={title} type="button" aria-haspopup="dialog" aria-expanded={isOpen} onClick={() => setOpen(true)}>{shortName}<ChevronUp size={16} aria-hidden="true" /></button></h3>
                {changes.map(({ label, before, after }) => <p key={label} className={`tabular-nums ${styles.count}`} data-pair={changes.length > 1 || undefined} aria-live="polite">
                    {label} {before.toLocaleString(locale)} → <b>{after.toLocaleString(locale)}</b><small>{t('land.stocks')}</small>
                </p>)}
                {words.length > 0 && <p className={styles.notes}>{words.join(' · ')}</p>}
            </div>
            {plan && <button type="button" aria-pressed={plan.isOn} className={styles.plan} onClick={plan.toggle}>{t('land.plan')}</button>}
            {take && <button type="button" disabled={take.isDisabled} className={styles.take} onClick={take.run}>{take.label}</button>}
        </div>
        {isOpen && <LandTcg t={t} land={land} stage={stage} name={name} level={level} changes={changes} notes={notes} relics={relics} desc={desc}
            plan={plan && { ...plan, toggle: () => { plan.toggle(); setOpen(false); } }} take={take}
            liftFrom={() => summary.current!.querySelector('canvas')!.getBoundingClientRect()}
            onClose={() => { flushSync(() => setOpen(false)); title.current?.focus({ preventScroll: true }); }}>{children}</LandTcg>}
    </>;
}

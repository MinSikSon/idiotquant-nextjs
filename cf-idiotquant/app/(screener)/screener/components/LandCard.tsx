'use client';

import { useState, type ReactNode } from 'react';
import { useLocale } from 'next-intl';
import { ChevronUp } from 'lucide-react';
import type { BuildTranslate } from '../buildWords';
import type { LandId } from '../land/grid';
import { tileImage } from '../land/images';
import type { CountChange } from './DiscoveryEditor';
import { SheetHead } from './SheetHead';
import styles from './landCard.module.css';

export function LandCard({ t, land, name, shortName, changes, notes, desc, children, plan, compare, take, onClose }: {
    t: BuildTranslate;
    land: LandId;
    name: string;
    shortName: string;
    changes: CountChange[];
    notes: string[];
    desc?: string;
    children?: ReactNode;
    plan?: { isOn: boolean; toggle: () => void };
    compare?: () => void;
    take?: { label: string; isDisabled: boolean; run: () => void };
    onClose: () => void;
}) {
    const locale = useLocale();
    const [isOpen, setOpen] = useState(false);
    const planButton = plan && <button type="button" aria-pressed={plan.isOn} className={styles.plan} onClick={plan.toggle}>{t('land.plan')}</button>;
    return <div className={styles.card} data-open={isOpen}>
        <SheetHead closeLabel={t('close')} onClose={onClose} />
        <img alt="" src={tileImage(land)} className={styles.tile} />
        <div className={styles.words}>
            <h3 id="land-title"><button type="button" aria-expanded={isOpen} onClick={() => setOpen(!isOpen)}>{isOpen ? name : shortName}<ChevronUp size={16} aria-hidden="true" /></button></h3>
            {changes.map(({ label, before, after }) => <p key={label} className={`tabular-nums ${styles.count}`} data-pair={changes.length > 1 || undefined} aria-live="polite">
                {label} {before.toLocaleString(locale)} → <b>{after.toLocaleString(locale)}</b><small>{t('land.stocks')}</small>
            </p>)}
            {isOpen && desc && <p>{desc}</p>}
            {notes.length > 0 && <p className={styles.notes}>{notes.join(' · ')}</p>}
        </div>
        {isOpen && children && <div className={styles.more}>{children}</div>}
        <div className={styles.tools}>
            {compare && <button type="button" aria-haspopup="dialog" className={styles.compare} onClick={compare}>{t('land.compare')}</button>}
            {!isOpen && planButton}
        </div>
        {isOpen && planButton}
        {take && <button type="button" disabled={take.isDisabled} className={styles.take} onClick={take.run}>{take.label}</button>}
    </div>;
}

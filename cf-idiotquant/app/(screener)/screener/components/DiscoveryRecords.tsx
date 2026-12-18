'use client';

import { useRef, useState } from 'react';
import { Check, Ticket, X } from 'lucide-react';
import { useStrategyText } from '@/i18n/strategy-labels';
import { buildWords } from '../buildWords';
import { discoveryPoints, discoverySkillsFor, progressionRecords, progressionRewards, type DiscoveryRecipe, type DiscoveryStrategy } from '../discovery';
import { useDiscoveryText } from './DiscoveryEditor';
import styles from '../screener.module.css';

const GRAHAM = new Set<DiscoveryStrategy>(['near_ncav', 'ncav', 'graham_number']);

export function DiscoveryRecords({ country, recipe, points }: {
    country: 'KR' | 'US';
    recipe: DiscoveryRecipe;
    points: number;
}) {
    const t = useDiscoveryText();
    const strategyText = useStrategyText();
    const words = buildWords(t, country);
    const records = progressionRecords(recipe);
    const rewards = progressionRewards(recipe);
    const skills = discoverySkillsFor(country, null, recipe.progression);
    const [selected, setSelected] = useState<DiscoveryStrategy | null>(null);
    const dialog = useRef<HTMLDialogElement>(null);
    const record = selected && records.find(entry => entry.id === selected && entry.revealed);
    const next = Math.min(...records.filter(entry => !entry.revealed).map(entry => entry.missing));
    const isGraham = record && GRAHAM.has(record.id);
    const open = () => { setSelected(null); dialog.current?.showModal(); };
    const close = () => { dialog.current?.close(); setSelected(null); };

    return <>
        {recipe.progression && <section className={styles.discoveryRewards} aria-labelledby="discovery-rewards-title">
            <h2 id="discovery-rewards-title">{t('rewardsTitle')}<strong>+{rewards.earned} P</strong></h2>
            <ul>
                <li><span>{t('rewardDiscover')}<small>{t('rewardDiscovered', { count: rewards.discovered })}</small></span><b>+2 P</b></li>
                <li><span>{t('rewardSkills')}<small>{Math.min(3, rewards.skilled)} / 3</small></span><b>{rewards.skilled >= 3 && '✓ '}+1 P</b></li>
                <li><span>{t('rewardCollection')}<small>{Math.min(3, rewards.discovered)} / 3</small></span><b>{rewards.discovered >= 3 && '✓ '}+2 P</b></li>
                <li><span>{t('rewardCollectionSix')}<small>{Math.min(6, rewards.discovered)} / 6</small></span><b>{rewards.discovered >= 6 && '✓ '}+4 P</b></li>
            </ul>
        </section>}
        <button type="button" className={styles.ticketToggle} aria-label={t('ticketOpen', { count: rewards.discovered, total: records.length })}
            aria-haspopup="dialog" onClick={open}>
            <span className={styles.ticketIcon}><Ticket size={24} strokeWidth={2} aria-hidden="true" /></span>
            <span className={styles.ticketToggleLabel}>{t('ticketTitle')}</span>
            <b>{rewards.discovered}/{records.length}</b>
        </button>
        <dialog ref={dialog} className={styles.ticketDialog} aria-labelledby="ticket-dialog-title"
            onClick={event => { if (event.target === event.currentTarget) close(); }}
            onClose={() => setSelected(null)}>
            <div className={styles.ticketDialogInner}>
                <header className={styles.ticketDialogHead}>
                    <h2 id="ticket-dialog-title" tabIndex={-1} autoFocus>{record ? t('collectionCard') : t('ticketTitle')}</h2>
                    <button type="button" aria-label={t('close')} onClick={record ? () => setSelected(null) : close}><X size={22} /></button>
                </header>
                {record ? <article className={styles.collectionCard}>
                    {isGraham && <div className={styles.collectionPortrait}>
                        <img src="/images/strategy-graham.jpg" alt={t('grahamAuthor')} />
                        <strong>{t('grahamAuthor')}</strong>
                    </div>}
                    <div className={styles.collectionStub}>
                        <div className={styles.collectionTitle}>
                            <h3>{strategyText(record.id)}</h3>
                            <b>{String(records.indexOf(record) + 1).padStart(2, '0')}<small>/{String(records.length).padStart(2, '0')}</small></b>
                        </div>
                        <span className={styles.collectionRecipeLabel}>{t('collectionRecipe')}</span>
                        <ul className={styles.collectionRecipe}>
                            {record.requirements.map(({ id, level }) => {
                                const skill = skills.find(item => item.id === id);
                                return <li key={id}>{skill ? words.levelLabel(skill, level - 1) : t('recordLevel', { name: words.icon(id), level })}</li>;
                            })}
                        </ul>
                        {isGraham && <>
                            <blockquote>{t('grahamQuote')}</blockquote>
                            <cite>{t('grahamBook')} · <a href="https://commons.wikimedia.org/wiki/File:Benjamin_Graham_(1894-1976)_portrait_on_23_March_1950.jpg" target="_blank" rel="noreferrer">{t('portraitSource')}</a></cite>
                        </>}
                        {record.id === 'magic_formula' && <cite>{t('magicAuthor')} · {t('magicBook')}</cite>}
                    </div>
                </article> : <>
                    <p className={styles.ticketTotal}>{t('ticketCount', { count: rewards.discovered, total: records.length })}</p>
                    <ul className={styles.ticketGrid} aria-live="polite">
                        {records.map(({ id, revealed }, index) => <li key={id} className={styles.ticketItem} data-found={revealed}>
                            {revealed ? <button type="button" onClick={() => setSelected(id)}>
                                <strong>{strategyText(id)}</strong><span><Check size={18} aria-hidden="true" /></span>
                            </button> : <span aria-label={t('ticketUnknown', { number: index + 1 })}>?</span>}
                        </li>)}
                    </ul>
                    {Number.isFinite(next) && <p className={styles.ticketHint}>
                        {t(points - discoveryPoints(recipe.build) >= next ? 'ticketHint' : 'ticketHintShort', { points: next })}
                    </p>}
                </>}
            </div>
        </dialog>
    </>;
}

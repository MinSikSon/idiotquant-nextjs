'use client';

import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { ChevronLeft, Ticket } from 'lucide-react';
import { buildWords } from '../buildWords';
import { discoverySkillsFor, progressionRecords, progressionRewards, recipePoints, type DiscoveryRecipe, type CollectionStrategy } from '../discovery';
import { collectionSources, collectionBookImages } from '../collectionSources';
import { useDiscoveryText } from './DiscoveryEditor';
import { SheetHead } from './SheetHead';
import { CONSTELLATION_CONDITIONS, StrategySky } from './StrategySky';
import { BONUS_POINTS, daysToNextLevel, type AttendanceLevel } from '@/lib/attendance';
import styles from '../screener.module.css';

const GRAHAM = new Set<CollectionStrategy>(['near_ncav', 'ncav', 'graham_number']);

export function DiscoveryRecords({ country, recipe, points, signup, attendance }: {
    country: 'KR' | 'US';
    recipe: DiscoveryRecipe;
    points: number;
    signup?: { bonus: number; done: boolean };
    attendance: AttendanceLevel | null;
}) {
    const t = useDiscoveryText();
    const strategyText = (id: CollectionStrategy) => t(`collectionStrategies.${id}.name`);
    const words = buildWords(t, country);
    const records = progressionRecords(recipe);
    const rewards = progressionRewards(recipe);
    const skills = discoverySkillsFor(country, null, recipe.progression);
    const [selected, setSelected] = useState<CollectionStrategy | null>(null);
    const dialog = useRef<HTMLDialogElement>(null);
    const book = useRef<HTMLDivElement>(null);
    const bookScroll = useRef(0);
    useLayoutEffect(() => { if (book.current) book.current.scrollTop = selected ? 0 : bookScroll.current; }, [selected]);
    const openCard = (id: CollectionStrategy) => { bookScroll.current = book.current?.scrollTop ?? 0; setSelected(id); };
    const record = selected && records.find(entry => entry.id === selected && entry.revealed);
    const next = Math.min(...records.filter(entry => !entry.revealed).map(entry => entry.missing));
    const isGraham = record && GRAHAM.has(record.id);
    const cover = record && collectionBookImages[record.id];
    const source = record ? t(`collectionStrategies.${record.id}.source`) : '';
    const constellations = (record ? record.requirements : []).filter(({ id }) => CONSTELLATION_CONDITIONS.has(id)).map(({ id }) => t(`constellations.${id}`));
    const isDocument = record && !isGraham && collectionSources[record.id].kind !== 'custom';
    const open = () => {
        bookScroll.current = 0;
        setSelected(null);
        dialog.current?.showModal();
        if (book.current) book.current.scrollTop = 0;
    };
    const close = () => { dialog.current?.close(); setSelected(null); };

    const earned = rewards.earned + (signup?.done ? signup.bonus : 0) + (attendance?.points ?? 0);
    const rewardGoals = <>
        {signup && !signup.done && <Link className={styles.rewardSignup} href={`/login?${new URLSearchParams({ callbackUrl: '/screener' })}`}>
            <span>{t('rewardSignup')}<small>{t('rewardSignupHint')}</small></span>
            <b>{t('rewardSignupAction', { points: signup.bonus })}</b>
        </Link>}
        <ul>
            {signup?.done && <RewardGoal label={t('rewardSignup')} points={signup.bonus} have={1} need={1} />}
            {attendance && <AttendanceReward level={attendance} />}
            <li><span>{t('rewardDiscover')}<small>{t('rewardDiscovered', { count: rewards.discovered })}</small><small>{t('collectionSource.rewardSplit')}</small></span></li>
            <RewardGoal label={t('rewardSkills')} points={1} have={rewards.skilled} need={3} />
            <RewardGoal label={t('rewardCollection')} points={2} have={rewards.discovered} need={3} />
            <RewardGoal label={t('rewardCollectionSix')} points={4} have={rewards.discovered} need={6} />
        </ul>
    </>;

    return <>
        {recipe.progression && <section className={styles.discoveryRewards} aria-labelledby="discovery-rewards-title">
            <h2 id="discovery-rewards-title">{t('rewardsTitle')}<strong>+{earned} P</strong></h2>
            {rewardGoals}
        </section>}
        <button type="button" className={styles.ticketToggle} aria-label={t('ticketOpen', { count: rewards.discovered, total: records.length })}
            aria-haspopup="dialog" onClick={open}>
            <span className={styles.ticketIcon}><Ticket size={24} strokeWidth={2} aria-hidden="true" /></span>
            <span className={styles.ticketToggleLabel}>{t('ticketTitle')}</span>
            <b>{rewards.discovered}/{records.length}</b>
            {recipe.progression && <em aria-hidden="true">+{earned}P</em>}
        </button>
        <dialog ref={dialog} className={styles.ticketDialog} aria-labelledby="ticket-dialog-title"
            onClick={event => { if (event.target === event.currentTarget) close(); }}
            onClose={() => setSelected(null)}>
            <div ref={book} className={styles.ticketDialogInner}>
                <SheetHead className={styles.ticketDialogHead} closeLabel={t('close')} onClose={close}
                    below={!record && <ol className={styles.ticketProgress} aria-hidden="true">
                        {records.map(({ id, revealed }) => <li key={id} data-found={revealed} />)}
                    </ol>}>
                    {record && <button type="button" className={styles.ticketBack} onClick={() => setSelected(null)}>
                        <ChevronLeft size={20} aria-hidden="true" />{t('ticketTitle')}
                    </button>}
                    <h2 id="ticket-dialog-title" tabIndex={-1} autoFocus>{record ? t('collectionCard') : t('ticketTitle')}</h2>
                    {!record && <p className={styles.ticketTotal}>{t('ticketCount', { count: rewards.discovered, total: records.length })}</p>}
                </SheetHead>
                {record ? <article key={record.id} className={styles.admitCard}>
                    <div className={styles.admitBanner} data-portrait={Boolean(isGraham)}>
                        {isGraham ? <img src="/images/strategy-graham.jpg" alt={t('grahamAuthor')} />
                            : isDocument ? <div className={styles.admitDocument}>
                                <div className={styles.admitDocumentCover}>
                                    <small>{t(cover ? 'collectionSource.book' : 'collectionSource.research')}</small>
                                    <strong>{source.split(' · ')[0]}</strong>
                                    {cover && <img src={cover.image} alt={source}
                                        onError={event => { event.currentTarget.hidden = true; }} referrerPolicy="no-referrer" />}
                                </div>
                                <div><strong>{source}</strong><small>{t('collectionSource.sourceHeading')}</small></div>
                            </div> : <StrategySky requirements={record.requirements} width={340} height={170} dot={3.4} />}
                        <p>{isGraham && <strong>{t('grahamAuthor')}</strong>}<span aria-hidden="true">ADMIT ONE</span></p>
                    </div>
                    <div className={styles.admitBody}>
                        <p className={styles.admitKicker}>{['STRATEGY TICKET', constellations.filter((name, index) => name !== constellations[index - 1]).join(' → ')].filter(Boolean).join(' · ')}</p>
                        <div className={styles.admitTitle}>
                            <h3>{strategyText(record.id)}</h3>
                            <span>{t(`collectionSource.${collectionSources[record.id].kind}`)}</span>
                        </div>
                        <p className={styles.admitDescription}>{t(`collectionStrategies.${record.id}.description`)}</p>
                        <div className={styles.admitRoute}>
                            <div className={styles.admitSky}><StrategySky requirements={record.requirements} width={118} height={120} dot={2.6} /></div>
                            <ol aria-label={t('collectionRecipe')}>
                                <li><small>{t('ticketStart')}</small><b>{t('ticketMyBuild')}</b></li>
                                {record.requirements.map(({ id, level, node }) => {
                                    const skill = skills.find(item => item.id === id);
                                    return <li key={node ?? id}><b>{skill ? words.levelLabel(skill, level - 1) : t('recordLevel', { name: words.icon(id), level })}</b></li>;
                                })}
                            </ol>
                        </div>
                        <details className={styles.admitSource}>
                            <summary>
                                <span>
                                    <strong>{t('collectionSource.sourceHeading')}</strong>
                                    <small>{source}</small>
                                </span>
                            </summary>
                            <p>{t(`collectionStrategies.${record.id}.detail`)}</p>
                            <div className={styles.admitSourceLinks}>
                                {collectionSources[record.id].url && <a href={collectionSources[record.id].url!} target="_blank" rel="noreferrer">{t('collectionSource.reference')} ↗</a>}
                                {cover && <a href={cover.source} target="_blank" rel="noreferrer">{t('collectionSource.imageSource')} ↗</a>}
                                {isGraham && <a href="https://commons.wikimedia.org/wiki/File:Benjamin_Graham_(1894-1976)_portrait_on_23_March_1950.jpg" target="_blank" rel="noreferrer">{t('portraitSource')} ↗</a>}
                            </div>
                        </details>
                    </div>
                    <footer className={styles.admitStub}>
                        <span><small>No.</small><b>{String(records.indexOf(record) + 1).padStart(2, '0')}<small>/{String(records.length).padStart(2, '0')}</small></b></span>
                        <i aria-hidden="true" />
                    </footer>
                </article> : <>
                    {recipe.progression && <details className={styles.ticketRewards} open={signup && !signup.done}>
                        <summary>{t('rewardsTitle')}<strong>+{earned} P</strong></summary>
                        {rewardGoals}
                    </details>}
                    <ul className={styles.ticketGrid} aria-live="polite">
                        {records.map(({ id, revealed, requirements, missing }, index) => <li key={id} className={styles.ticketItem} data-found={revealed}>
                            {revealed ? <button type="button" onClick={() => openCard(id)}>
                                <span className={styles.ticketNumber}>{String(index + 1).padStart(2, '0')}<b aria-hidden="true">★</b></span>
                                <StrategySky requirements={requirements} width={100} height={64} dot={2.4} />
                                <span className={styles.ticketName}><strong>{strategyText(id)}</strong></span>
                            </button> : <span aria-label={t('ticketUnknown', { number: index + 1 })}>
                                <span className={styles.ticketNumber}>{String(index + 1).padStart(2, '0')}</span>
                                <b aria-hidden="true">?</b>
                                <small>{Number.isFinite(missing) ? t('ticketMissing', { points: missing }) : t('starRouteBlocked')}</small>
                            </span>}
                        </li>)}
                    </ul>
                    {Number.isFinite(next) && <p className={styles.ticketHint}>
                        {t(points - recipePoints(recipe) >= next ? 'ticketHint' : 'ticketHintShort', { points: next })}
                    </p>}
                </>}
            </div>
        </dialog>
    </>;
}

function RewardGoal({ label, points, have, need }: { label: string; points: number; have: number; need: number }) {
    const t = useDiscoveryText();
    const reached = Math.min(have, need);
    const done = reached === need;
    return <li data-done={done}>
        <span>{label}<small>{need > 1 && `${reached} / ${need} · `}{done ? t('rewardDone') : t('rewardRemaining', { count: need - reached })}</small></span>
        <b>{done && '✓ '}+{points} P</b>
        <i className={styles.rewardBar} style={{ '--progress': `${reached / need * 100}%` } as CSSProperties} aria-hidden="true" />
    </li>;
}

function AttendanceReward({ level }: { level: AttendanceLevel }) {
    const t = useDiscoveryText();
    const progress = level.need ? level.xp / level.need * 100 : 100;
    return <li data-done={!level.need}>
        <span>{t('rewardAttendance', { level: level.level })}<small>{level.need
            ? level.nextBonus
                ? t('rewardAttendanceNext', { days: daysToNextLevel(level), level: level.nextBonus, points: BONUS_POINTS })
                : t('rewardAttendanceDays', { days: daysToNextLevel(level) })
            : t('rewardAttendanceMax')}</small></span>
        <b>{!level.need && '✓ '}+{level.points} P</b>
        <i className={styles.rewardBar} style={{ '--progress': `${progress}%` } as CSSProperties} aria-hidden="true" />
    </li>;
}

'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ChevronDown, ChevronUp, Tent } from 'lucide-react';
import { updateAttendance } from '@/components/attendance';
import { attendanceLevel, type AttendanceLevel } from '@/lib/attendance';
import { EXPEDITION_DAYS, EXPEDITION_XP } from '@/lib/expedition';
import type { ExpeditionJournalView, ExpeditionState, ExpeditionTripView } from '@/lib/expeditionView';
import { useClientQuery } from '@/lib/utils/clientQuery';
import { readDiscoveryCode, recipeNodes, recipePoints, type DiscoveryRecipe } from '../discovery';
import { gearedImage, heroImage, swordImage } from '../land/images';
import { heroGear, heroSkills, heroStance, heroSword, type HeroForm } from '../land/skills';
import { SCREENER_BUILD_GENERATION, type SavedScreenerBuild } from '../savedBuild';
import { useRecipeText } from './useRecipeText';
import { Changes, percent } from './Changes';
import { MailingPage, type MailingSettings } from './MailingPage';
import { Conditions, PastTrip } from './PastTrip';
import { WoodSheet, showFromRow } from './WoodSheet';
import screenerStyles from '../screener.module.css';
import land from './land.module.css';
import styles from './expedition.module.css';

type View = { kind: 'now' } | { kind: 'past' } | { kind: 'mail' } | { kind: 'album' } | { kind: 'journal'; id: number } | { kind: 'grown'; xp: number; gained: number };
type Tab = 'now' | 'album' | 'mail';
type Destination = 'past' | 'future';
type Answer = { state?: ExpeditionState; attendance?: { xp: number; gained: number }; error?: string };

const loadExpedition = async (signal: AbortSignal) => {
    const response = await fetch('/api/user/expedition', { signal, cache: 'no-store' });
    if (!response.ok) throw new Error('expedition_unavailable');
    return (await response.json() as { state: ExpeditionState }).state;
};
const geared = (recipe: DiscoveryRecipe) => gearedImage(heroStance(recipeNodes(recipe)).form, heroGear(heroSkills(recipeNodes(recipe))));
const portraitOf = ({ form, build }: { form: string; build: SavedScreenerBuild | null }) => {
    const recipe = build && readDiscoveryCode(build.code)?.recipe;
    return recipe ? geared(recipe) : heroImage(form as HeroForm);
};

export function ExpeditionButton({ userId, attendance, country, recipe, build, blocked, mailing, onDeparted, wearing, initialOpen, onSettled }: {
    userId: string | undefined;
    attendance: AttendanceLevel | null;
    country: 'KR' | 'US';
    recipe: DiscoveryRecipe;
    build: SavedScreenerBuild;
    blocked: boolean;
    mailing: { settings: MailingSettings | null | undefined; buildSaved: boolean; confirmToken: string | null; onSettings: (settings: MailingSettings) => void; onReload: () => void };
    onDeparted: (build: SavedScreenerBuild) => void;
    wearing: { resetsLeft: number | null; needsReset: (build: SavedScreenerBuild) => boolean; wear: (build: SavedScreenerBuild) => Promise<boolean> };
    initialOpen: 'now' | 'mail' | null;
    onSettled: () => void;
}) {
    const t = useTranslations('expedition');
    const { name: buildName, conditions } = useRecipeText(country, recipe);
    const { result, retry } = useClientQuery(userId ? loadExpedition : null, userId ?? '');
    const [updated, setUpdated] = useState<{ userId: string; state: ExpeditionState }>();
    const [open, setOpen] = useState(!!initialOpen);
    const [view, setView] = useState<View>({ kind: initialOpen ?? 'now' });
    const [chosen, setChosen] = useState<Destination>('past');
    const [confirmToken, setConfirmToken] = useState(mailing.confirmToken);
    const [pending, setPending] = useState(false);
    const [grown, setGrown] = useState<{ xp: number; gained: number }>();
    const [error, setError] = useState<string | null>(null);
    const state = updated && updated.userId === userId ? updated.state : result?.data;
    const trip = state?.trip ?? null, journals = state?.journals ?? [];
    const journal = view.kind === 'journal' ? journals.find(item => item.id === view.id) : undefined;
    const sword = swordImageFor(attendance);
    const empty = recipePoints(recipe) === 0, pastOpen = build.view !== 'US', destination = pastOpen ? chosen : 'future';

    const show = (next: View) => { setError(null); setView(next); };
    const close = () => { setOpen(false); show({ kind: 'now' }); onSettled(); };
    const ask = async (body: object, onAnswer: (answer: Answer) => void) => {
        if (!userId) return;
        setPending(true);
        setError(null);
        const response = await fetch('/api/user/expedition', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
        const answer = await response?.json().catch(() => null) as Answer | null;
        setPending(false);
        if (!response?.ok || !answer?.state) { setError(answer?.error ?? t('loadFailed')); setUpdated(undefined); retry(); return; }
        setUpdated({ userId, state: answer.state });
        onAnswer(answer);
    };
    const goPast = () => show({ kind: 'past' });
    const depart = () => ask({ action: 'depart', ...build, generation: SCREENER_BUILD_GENERATION }, () => onDeparted(build));
    const receive = () => ask({ action: 'receive' }, ({ state: next, attendance: grown }) => {
        if (!grown || !next) return;
        updateAttendance(userId!, grown.xp);
        setView({ kind: 'journal', id: next.journals[0].id });
        setGrown(grown);
    });
    const wear = async (item: SavedScreenerBuild) => {
        setPending(true);
        const worn = await wearing.wear(item);
        setPending(false);
        if (worn) close(); else setError(t('wearFailed'));
    };

    const now = (): { title: string; body: ReactNode; footer?: ReactNode } => {
        if (!userId) return {
            title: t('prepare'), body: <Prepare portrait={geared(recipe)} sword={sword} buildName={buildName} />,
            footer: <Link className={`${land.pixelButton} ${land.primary} ${styles.link}`} href={`/login?${new URLSearchParams({ callbackUrl: '/screener?expedition=1' })}`}>{t('signIn')}</Link>,
        };
        if (!state) return {
            title: t('short'), body: result?.error ? <p role="alert">{t('loadFailed')}</p> : <p role="status">{t('loading')}</p>,
            footer: result?.error ? <button type="button" className={`${land.pixelButton} ${land.primary}`} onClick={retry}>{t('reload')}</button> : undefined,
        };
        if (trip?.home) return {
            title: t('homeTitle'), body: <><Portrait src={portraitOf(trip)} sword={sword} /><p>{t('homeText', { count: trip.picks.length })}</p></>,
            footer: <button type="button" className={`${land.pixelButton} ${land.primary}`} disabled={pending} onClick={() => void receive()}>{t(pending ? 'receiving' : 'receive')}</button>,
        };
        if (trip) return { title: trip.day ? t('dayTitle', { day: trip.day }) : t('justLeft'), body: <Away trip={trip} sword={sword} onPast={pastOpen && !empty && !blocked ? goPast : null} /> };
        return {
            title: t('prepare'), body: <><Portrait src={geared(recipe)} sword={sword} />
                <div className={styles.build}><span>{t('wearing')}</span><strong>{buildName}</strong><Conditions conditions={conditions} /></div>
                {empty ? <p>{t('empty')}</p> : <Destinations chosen={destination} pastOpen={pastOpen} onChoose={setChosen} />}</>,
            footer: <button type="button" className={`${land.pixelButton} ${land.primary}`} disabled={pending || blocked || empty} onClick={() => destination === 'past' ? goPast() : void depart()}>{t(pending ? 'sending' : `past.leave.${destination}`)}</button>,
        };
    };
    const page = (): { title: string; tab?: Tab; body: ReactNode; footer?: ReactNode } => {
        if (view.kind === 'grown') return {
            title: t('grown'), body: <Grown portrait={geared(recipe)} sword={swordImageFor(attendanceLevel(view.xp))} {...view} />,
            footer: <button type="button" className={`${land.pixelButton} ${land.primary}`} onClick={close}>{t('done')}</button>,
        };
        if (journal && grown) return {
            title: t('journalTitle', { number: journal.number }), body: <Journal journal={journal} />,
            footer: <button type="button" className={`${land.pixelButton} ${land.primary}`} onClick={() => show({ kind: 'grown', ...grown })}>{t('read')}</button>,
        };
        const current = now();
        if (view.kind === 'mail') return {
            title: current.title, tab: 'mail',
            body: <MailingPage signedIn={!!userId} settings={mailing.settings} buildSaved={mailing.buildSaved} onSettings={mailing.onSettings} onReload={mailing.onReload}
                confirmToken={confirmToken} onConfirmed={() => { setConfirmToken(null); onSettled(); }} />,
        };
        if (view.kind === 'album') return { title: current.title, tab: 'album', body: <Album journals={journals} pending={pending} onWear={item => void wear(item)}
                resetsFor={item => wearing.needsReset(item) ? wearing.resetsLeft ?? 0 : null} /> };
        return { ...current, tab: 'now' };
    };
    const past = open && view.kind === 'past', shown = open && !past ? page() : null;
    const badge = trip && (trip.home ? '!' : `${trip.day}/${trip.days}`);

    return <>
        <button type="button" className={screenerStyles.expeditionToggle} data-home={trip?.home || undefined} aria-haspopup="dialog" aria-expanded={open}
            aria-label={`${t('open')}${trip ? ` · ${trip.home ? t('homeTitle') : trip.day ? t('dayTitle', { day: trip.day }) : t('justLeft')}` : ''}`} onClick={() => setOpen(true)}>
            <span className={screenerStyles.toolIcon}><Tent size={24} strokeWidth={2} aria-hidden="true" /></span>
            <span className={screenerStyles.toolLabel}>{t('short')}</span>
            {badge && <em aria-hidden="true">{badge}</em>}
        </button>
        {past && <PastTrip code={build.code} buildName={buildName} conditions={conditions} hero={geared(recipe)} sword={sword()} onClose={close}
            onFuture={trip || !state ? null : () => { show({ kind: 'now' }); void depart(); }} />}
        {shown && <WoodSheet tall={view.kind === 'now' && !!state && !trip} label={shown.title} closeLabel={t('close')} onClose={close} footer={shown.footer}
            tabs={shown.tab && <div role="tablist" className={land.sheetTabs}>
                {(userId ? ['now', 'album', 'mail'] as const : ['now', 'mail'] as const).map(tab => <button key={tab} type="button" role="tab" aria-selected={tab === shown.tab} onClick={() => show({ kind: tab })}>{t(`tabs.${tab}`)}</button>)}
            </div>}>
            <div className={styles.page}>{shown.body}{error && <p role="alert">{error}</p>}</div>
        </WoodSheet>}
    </>;
}

const swordImageFor = (attendance: AttendanceLevel | null) => () => swordImage(heroSword(attendance?.level ?? 1).level);

function Portrait({ src, sword }: { src: string; sword: () => string }) {
    return <div className={styles.portrait}><div className={land.figure} data-terrain="grass">
        <img alt="" src={src} /><img alt="" className={land.sword} src={sword()} />
    </div></div>;
}

function Prepare({ portrait, sword, buildName }: { portrait: string; sword: () => string; buildName: string }) {
    const t = useTranslations('expedition');
    return <>
        <Portrait src={portrait} sword={sword} />
        <p className={styles.build}><span>{t('wearing')}</span><strong>{buildName}</strong></p>
        <p>{t('explain')} <strong>{t('returns', { days: EXPEDITION_DAYS })}</strong></p>
    </>;
}

function Destinations({ chosen, pastOpen, onChoose }: { chosen: Destination; pastOpen: boolean; onChoose: (destination: Destination) => void }) {
    const t = useTranslations('expedition');
    return <div role="group" aria-label={t('past.choose')} className={styles.places}>
        <button type="button" className={styles.place} data-to="past" aria-pressed={chosen === 'past'} disabled={!pastOpen} onClick={() => onChoose('past')}>
            <i aria-hidden="true" /><span><strong>{t('past.past')}</strong><small>{t(pastOpen ? 'past.pastText' : 'past.onlyKr')}</small></span><em>{t('past.practice')}</em>
        </button>
        <button type="button" className={styles.place} data-to="future" aria-pressed={chosen === 'future'} onClick={() => onChoose('future')}>
            <i aria-hidden="true" /><span><strong>{t('past.future')}</strong><small>{t('past.futureText', { days: EXPEDITION_DAYS })}</small></span><em>{t('xp', { xp: EXPEDITION_XP })}</em>
        </button>
    </div>;
}

function Away({ trip, sword, onPast }: { trip: ExpeditionTripView; sword: () => string; onPast: (() => void) | null }) {
    const t = useTranslations('expedition');
    return <>
        <Portrait src={portraitOf(trip)} sword={sword} />
        <p className={styles.quiet}>{t('left', { days: trip.days - trip.day })}</p>
        {trip.letters.length ? <ol className={styles.letters}>{trip.letters.toReversed().map(letter => <li key={letter.day}>
            <small>{t('letterDay', { day: letter.day })}</small><strong>{letter.title}</strong><span>{letter.text}</span>
        </li>)}</ol> : <p>{t('noLetters')}</p>}
        <h3 className={styles.heading}>{t('watching')}<small>{t('since')}</small></h3>
        <Changes rows={trip.picks} />
        {onPast && <button type="button" className={styles.place} data-to="past" onClick={onPast}>
            <i aria-hidden="true" /><span><strong>{t('past.waiting')}</strong><small>{t('past.waitingText')}</small></span><em>{t('past.practice')}</em>
        </button>}
    </>;
}

function Journal({ journal }: { journal: ExpeditionJournalView }) {
    const t = useTranslations('expedition');
    const mixed = journal.rows.some(row => row.market !== journal.market);
    return <>
        <p className={styles.build}><span>{t('wore')}</span><strong>{journal.name}</strong></p>
        <Changes rows={journal.rows} />
        <dl className={styles.summary}>
            <dt>{mixed ? t('averageOf', { market: t(journal.market) }) : t('average')}</dt><dd>{journal.average === null ? t('noPrice') : percent(journal.average)}</dd>
            {journal.index && <><dt>{journal.index.name}</dt><dd>{percent(journal.index.change)}</dd></>}
        </dl>
        <p className={styles.quiet}>{t('caution')}</p>
    </>;
}

function Grown({ portrait, sword, xp, gained }: { portrait: string; sword: () => string; xp: number; gained: number }) {
    const t = useTranslations('expedition');
    const before = attendanceLevel(xp - gained), after = attendanceLevel(xp);
    return <>
        <Portrait src={portrait} sword={sword} />
        <p className={styles.gain}>{t('xp', { xp: gained })}</p>
        <p className={styles.level}><span>Lv.{after.level}</span><span className={land.growth} aria-hidden="true"><i style={{ width: `${after.need ? after.xp / after.need * 100 : 100}%` }} /></span><span>{after.need ? `${after.xp} / ${after.need}` : 'MAX'}</span></p>
        {after.level > before.level && <p><strong>{t('levelUp', { from: before.level, to: after.level, points: after.points - before.points })}</strong></p>}
        <p className={styles.quiet}>{t('grownText')}</p>
    </>;
}

function Album({ journals, pending, resetsFor, onWear }: {
    journals: ExpeditionJournalView[];
    pending: boolean;
    resetsFor: (build: SavedScreenerBuild) => number | null;
    onWear: (build: SavedScreenerBuild) => void;
}) {
    const t = useTranslations('expedition');
    const [read, setRead] = useState<number | null>(null);
    if (!journals.length) return <p>{t('noJournals')}</p>;
    return <ul className={styles.album}>{journals.map(journal => {
        const reading = journal.id === read, Chevron = reading ? ChevronUp : ChevronDown;
        const left = journal.build && resetsFor(journal.build);
        return <li key={journal.id}>
            <button type="button" className={styles.row} aria-expanded={reading} onClick={() => setRead(reading ? null : journal.id)}>
                <img alt="" src={portraitOf(journal)} />
                <span><strong>{t('journalTitle', { number: journal.number })}</strong><small>{journal.name}</small></span>
                <b>{journal.average === null ? t('noPrice') : percent(journal.average)}</b><Chevron size={18} aria-hidden="true" />
            </button>
            {reading && <div ref={showFromRow} className={styles.journal}>
                <Journal journal={journal} />
                <Conditions conditions={journal.conditions} />
                {!journal.build ? <p>{t('cannotWear')}</p> : left !== null && <p>{t('wearCost', { left })}</p>}
                {journal.build && <button type="button" className={land.pixelButton} disabled={pending || left === 0} onClick={() => onWear(journal.build!)}>{t('wear')}</button>}
            </div>}
        </li>;
    })}</ul>;
}

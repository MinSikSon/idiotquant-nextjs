'use client';

import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ChevronDown, ChevronRight, ChevronUp, Undo2 } from 'lucide-react';
import { updateAttendance } from '@/components/attendance';
import { useMobilePageHeader, useMobileViewport } from '@/components/mobile-page-header';
import { attendanceLevel, type AttendanceLevel } from '@/lib/attendance';
import { averageChange, EXPEDITION_DAYS, EXPEDITION_XP } from '@/lib/expedition';
import type { ExpeditionLocation } from '@/lib/staminaExpedition';
import type { ExpeditionJournalView, ExpeditionState, ExpeditionTripView } from '@/lib/expeditionView';
import { useClientQuery } from '@/lib/utils/clientQuery';
import { readDiscoveryCode, recipeNodes, recipePoints, type DiscoveryRecipe } from '../discovery';
import { gearedImage, heroImage, swordImage } from '../land/images';
import type { Facing, HeroGear } from '../land/heroes';
import { heroStance, type HeroForm } from '../land/skills';
import { type SavedScreenerBuild } from '../savedBuild';
import { useRecipeText } from './useRecipeText';
import { Changes, percent } from './Changes';
import { Ground, Road, type Traveler } from './ExpeditionRoad';
import { MailingPage, type MailingSettings } from './MailingPage';
import { Conditions, PastTrip } from './PastTrip';
import { WoodSheet, showFromRow } from './WoodSheet';
import { useDiscoveryText } from './DiscoveryEditor';
import { moreJournalXp } from '../land/relicEffects';
import { durationText, useForge, usePastWait } from './useForge';
import { useHydrated } from './useHydrated';
import { useStaminaExpedition } from './useStaminaExpedition';
import { useCardReveal } from './BattleTable';
import { BattleActions, StaminaExpedition, StaminaLeft } from './StaminaExpedition';
import screenerStyles from '../screener.module.css';
import land from './land.module.css';
import styles from './expedition.module.css';
import battle from './battle.module.css';

type View = { kind: 'now' } | { kind: 'past' } | { kind: 'mail' } | { kind: 'album' } | { kind: 'journal'; id: number };
const TABS = ['now', 'album'] as const;
type Tab = typeof TABS[number];
type Answer = { state?: ExpeditionState; attendance?: { xp: number; gained: number }; error?: string };

const loadExpedition = async (signal: AbortSignal) => {
    const response = await fetch('/api/user/expedition', { signal, cache: 'no-store' });
    if (!response.ok) throw new Error('expedition_unavailable');
    return (await response.json() as { state: ExpeditionState }).state;
};
const geared = (recipe: DiscoveryRecipe, gear: HeroGear, facing?: Facing) => gearedImage(heroStance(recipeNodes(recipe)).form, gear, facing);
const portraitOf = ({ form, build }: { form: string; build: SavedScreenerBuild | null }, gear: HeroGear) => {
    const recipe = build && readDiscoveryCode(build.code)?.recipe;
    return recipe ? geared(recipe, gear) : heroImage(form as HeroForm);
};

export function ExpeditionButton({ userId, attendance, country, recipe, build, blocked, mailing, wearing, open, initialView, onOpen, onClose, onSettled }: {
    userId: string | undefined;
    attendance: AttendanceLevel | null;
    country: 'KR' | 'US';
    recipe: DiscoveryRecipe;
    build: SavedScreenerBuild;
    blocked: boolean;
    mailing: { settings: MailingSettings | null | undefined; buildSaved: boolean; confirmToken: string | null; onSettings: (settings: MailingSettings) => void; onReload: () => void };
    wearing: { blocked: (build: SavedScreenerBuild) => boolean; wear: (build: SavedScreenerBuild) => void };
    open: boolean;
    initialView: 'now' | 'mail';
    onOpen: () => void;
    onClose: () => void;
    onSettled: () => void;
}) {
    const t = useTranslations('expedition');
    const hydrated = useHydrated(), header = useMobilePageHeader(), mobile = useMobileViewport();
    const { name: buildName, conditions } = useRecipeText(country, recipe);
    const { result, retry } = useClientQuery(userId ? loadExpedition : null, userId ?? '');
    const { forge, leavePast } = useForge(userId), gear = forge?.gear ?? {}, past = usePastWait(forge), journalXp = EXPEDITION_XP + moreJournalXp(forge?.relics);
    const words = useDiscoveryText(), pastAgain = past.wait > 0 ? t('past.again', { time: durationText(words, past.wait) }) : null;
    const [updated, setUpdated] = useState<{ userId: string; state: ExpeditionState }>();
    const [view, setView] = useState<View>({ kind: initialView });
    const [chosen, setLocation] = useState<ExpeditionLocation>('forest');
    const stamina = useStaminaExpedition(userId, !mobile || open && view.kind === 'now'), reveal = useCardReveal(stamina.battle?.cards, !stamina.pending);
    const location = stamina.run?.location ?? chosen;
    if (location !== chosen) setLocation(location);
    const [confirmToken, setConfirmToken] = useState(mailing.confirmToken);
    const [pending, setPending] = useState(false);
    const [grown, setGrown] = useState<{ xp: number; gained: number }>();
    const [error, setError] = useState<string | null>(null);
    const state = updated && updated.userId === userId ? updated.state : result?.data;
    const trip = state?.trip ?? null, journals = state?.journals ?? [];
    const headline = trip && (trip.home ? t('stockTrip.home') : trip.day ? t('stockTrip.day', { day: trip.day }) : t('stockTrip.left'));
    const journal = view.kind === 'journal' ? journals.find(item => item.id === view.id) : undefined;
    const sword = () => swordImage(stamina.state?.sword ?? forge?.sword ?? 1);
    const traveler = (portrait: string): Traveler => ({ portrait, sword: sword() });
    const empty = recipePoints(recipe) === 0, pastOpen = build.view !== 'US';
    const awake = empty ? t('past.empty') : !pastOpen ? t('past.onlyKr') : blocked ? t('past.blocked') : null;

    const show = (next: View) => { setError(null); setView(next); };
    const close = () => { show({ kind: 'now' }); onClose(); onSettled(); };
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
    const receive = () => ask({ action: 'receive' }, ({ state: next, attendance: grown }) => {
        if (!grown || !next) return;
        updateAttendance(userId!, grown.xp);
        setView({ kind: 'journal', id: next.journals[0].id });
        setGrown(grown);
    });
    const wear = (item: SavedScreenerBuild) => { wearing.wear(item); close(); };

    const now = (): { title: string; body: ReactNode; footer?: ReactNode } => {
        if (!userId) return {
            title: t('prepare'), body: <Prepare traveler={traveler(geared(recipe, gear))} buildName={buildName} />,
            footer: <Link className={`${land.pixelButton} ${land.primary} ${styles.link}`} href={`/login?${new URLSearchParams({ callbackUrl: '/screener?expedition=1' })}`}>{t('signIn')}</Link>,
        };
        return {
            title: t('stamina.title'),
            body: <>
                {trip && <button type="button" className={battle.trip} disabled={pending} onClick={() => trip.home ? void receive() : show({ kind: 'album' })}>
                    <span><strong>{headline}</strong>
                        <small>{trip.home ? t('readXp', { xp: journalXp }) : t('stockTrip.back', { days: trip.days - trip.day, xp: journalXp })}</small></span>
                    <em>{t(trip.home ? pending ? 'receiving' : 'receive' : 'stockTrip.letters')}</em>
                </button>}
                <StaminaExpedition {...stamina} reveal={reveal} traveler={traveler(geared(recipe, gear, 'SE'))} winner={traveler(geared(recipe, gear))} location={location} onLocation={setLocation}>
                    <button type="button" className={battle.past} disabled={!!awake || !!pastAgain} onClick={goPast}>
                        <span>{t('past.past')}<small>{awake ?? pastAgain ?? t('past.practice')}</small></span><ChevronRight size={20} aria-hidden="true" />
                    </button>
                </StaminaExpedition>
            </>,
            footer: <BattleActions {...stamina} reveal={reveal} location={location} />,
        };
    };
    const album = (): { title: string; body: ReactNode; footer?: ReactNode } => {
        const title = t('tabs.album');
        if (!state) return {
            title,
            body: <p role={result?.error ? 'alert' : 'status'}>{t(result?.error ? 'loadFailed' : 'loading')}</p>,
            footer: result?.error ? <button type="button" className={`${land.pixelButton} ${land.primary}`} onClick={retry}>{t('reload')}</button> : undefined,
        };
        return {
            title,
            body: <>
                {trip && (trip.home
                    ? <Returned trip={trip} traveler={traveler(portraitOf(trip, gear))} attendance={attendance} xp={journalXp} />
                    : <Away key={trip.day} trip={trip} traveler={traveler(portraitOf(trip, gear))} />)}
                <Album journals={journals} blocked={wearing.blocked} onWear={wear} />
            </>,
            footer: trip?.home ? <button type="button" className={`${land.pixelButton} ${land.primary}`} disabled={pending} onClick={() => void receive()}>{t(pending ? 'receiving' : 'receive')}</button> : undefined,
        };
    };
    const page = (): { title: string; tab?: Tab; body: ReactNode; footer?: ReactNode } => {
        if (journal && grown) return {
            title: t('journalTitle', { number: journal.number }),
            body: <>
                <Road day={EXPEDITION_DAYS} traveler={traveler(portraitOf(journal, gear))} />
                <Changes rows={journal.rows} />
                <Summary journal={journal} />
                <Growth attendance={attendanceLevel(grown.xp)} before={attendanceLevel(grown.xp - grown.gained)}>{t('gotXp', { xp: grown.gained })}</Growth>
                <p className={styles.quiet}>{t('caution')}</p>
            </>,
            footer: <button type="button" className={`${land.pixelButton} ${land.primary} ${land.withIcon} ${land.back}`} onClick={close}><Undo2 size={20} strokeWidth={2.5} aria-hidden="true" />{t('done')}</button>,
        };
        if (view.kind === 'mail') return {
            title: t('mailTitle'),
            body: <MailingPage signedIn={!!userId} settings={mailing.settings} buildSaved={mailing.buildSaved} onSettings={mailing.onSettings} onReload={mailing.onReload}
                confirmToken={confirmToken} onConfirmed={() => { setConfirmToken(null); onSettled(); }} />,
        };
        if (view.kind === 'album') return { ...album(), tab: 'album' };
        return { ...now(), tab: userId ? 'now' : undefined };
    };
    const travelling = open && view.kind === 'past', shown = hydrated && open && !travelling ? page() : null;

    return <>
        <button type="button" className={screenerStyles.expeditionToggle} data-home={trip?.home || undefined} aria-haspopup="dialog" aria-expanded={open}
            aria-label={`${t('open')}${headline ? ` · ${headline}` : ''}`} onClick={onOpen}>
            <span className={screenerStyles.toolIcon}><Tent /></span>
            <span className={screenerStyles.toolLabel}>{t('short')}</span>
            {trip?.home && <em aria-hidden="true">!</em>}
        </button>
        {header?.infoTarget && !mobile && createPortal(<button type="button" data-land-trip className={screenerStyles.tripCell} aria-haspopup="dialog" aria-expanded={open} onClick={onOpen}>
            <small>{trip?.home ? t('homeTitle') : t(stamina.state ? 'stamina.short' : 'short')}</small>
            <span>{trip?.home ? t('receive') : stamina.state ? <StaminaLeft {...stamina} reveal={reveal} /> : t('prepare')}</span>
        </button>, header.infoTarget)}
        {travelling && <PastTrip code={build.code} buildName={buildName} conditions={conditions} hero={geared(recipe, gear)} sword={sword()} onLeave={leavePast} onClose={close} onFinish={() => show({ kind: 'now' })} />}
        {shown && <WoodSheet tall={!!userId} tabsBeside={shown.tab && 'always'} label={shown.title} closeLabel={t('close')} onClose={close} footer={shown.footer}
            tabs={shown.tab && <div role="tablist" className={land.sheetTabs}>
                {TABS.map(tab => <button key={tab} type="button" role="tab" aria-selected={tab === shown.tab} onClick={() => show({ kind: tab })}>{t(`tabs.${tab}`)}</button>)}
            </div>}>
            <div className={styles.page}>{shown.body}{error && <p role="alert">{error}</p>}</div>
        </WoodSheet>}
    </>;
}

const TENT = ['.....k.k.....', '......k......', '.....kok.....', '.....kok.....', '....kooyk....', '....kooyk....', '...koooyyk...', '...kookyyk...', '..kookkkyyk..', '..kookkkyyk..', '.kookkkkkyyk.', 'kkkkkkkkkkkkk'];
const TENT_COLORS: Record<string, string> = { k: '#3c2018', o: '#e8842c', y: '#ffc040' };

const Tent = () => <svg width="26" height="24" viewBox="0 0 13 12" shapeRendering="crispEdges" aria-hidden="true">
    {TENT.flatMap((row, y) => [...row].map((cell, x) => cell in TENT_COLORS && <rect key={`${x} ${y}`} x={x} y={y} width="1" height="1" fill={TENT_COLORS[cell]} />))}
</svg>;

function Prepare({ traveler, buildName }: { traveler: Traveler; buildName: string }) {
    const t = useTranslations('expedition');
    return <>
        <div className={styles.town}><Ground terrain="town" lit traveler={traveler} /></div>
        <p className={styles.build}><span>{t('wearing')}</span><strong>{buildName}</strong></p>
        <p>{t('stamina.guest')}</p>
    </>;
}

function Away({ trip, traveler }: { trip: ExpeditionTripView; traveler: Traveler }) {
    const t = useTranslations('expedition');
    const [day, setDay] = useState(trip.day);
    const letter = trip.letters.find(item => item.day === day);
    const market = trip.picks[0].market, average = averageChange(trip.picks.filter(pick => pick.market === market).map(pick => pick.change));
    const mixed = trip.picks.some(pick => pick.market !== market);
    return <>
        <Road day={trip.day} traveler={traveler} cell={(at, ground) =>
            <button key={at} type="button" aria-pressed={at === day} disabled={at > trip.day} onClick={() => setDay(at)}>{ground}{t('letterDay', { day: at })}</button>} />
        {letter ? <div className={styles.build} aria-live="polite"><span>{t('letterOf', { day })}</span><strong>{letter.title}</strong><span>{letter.text}</span></div> : <p className={styles.build}>{t('noLetters')}</p>}
        <h3 className={styles.heading}>{t('watching')}{average !== null && <small>{mixed ? t('averageOf', { market: t(market) }) : t('awayAverage')} <b>{percent(average)}</b></small>}</h3>
        <Changes rows={trip.picks} />
        <div className={styles.worn}><p><span>{t('wore')}</span><strong>{trip.name}</strong></p><Conditions conditions={trip.conditions} /></div>
    </>;
}

function Returned({ trip, traveler, attendance, xp }: { trip: ExpeditionTripView; traveler: Traveler; attendance: AttendanceLevel | null; xp: number }) {
    const t = useTranslations('expedition');
    return <>
        <div className={styles.town}><Ground terrain="town" lit traveler={traveler} /></div>
        <Road day={trip.day} />
        <p className={styles.build}><strong>{t('homeText', { count: trip.picks.length })}</strong><span>{t('grownText')}</span></p>
        {attendance && <Growth attendance={attendance}>{t('readXp', { xp })}</Growth>}
    </>;
}

function Growth({ attendance: { level, xp, need, points }, before, children }: { attendance: AttendanceLevel; before?: AttendanceLevel; children: ReactNode }) {
    const t = useTranslations('expedition');
    return <div className={styles.build}>
        <p className={styles.level}><strong>Lv.{level}</strong><span className={land.growth} aria-hidden="true"><i style={{ width: `${need ? xp / need * 100 : 100}%` }} /></span><span>{need ? `${xp} / ${need}` : 'MAX'}</span></p>
        <p className={styles.gained}><b>{children}</b>{before && level > before.level && <span>{t('levelUp', { from: before.level, to: level, points: points - before.points })}</span>}</p>
    </div>;
}

const isMixed = (journal: ExpeditionJournalView) => journal.rows.some(row => row.market !== journal.market);

function Summary({ journal }: { journal: ExpeditionJournalView }) {
    const t = useTranslations('expedition');
    return <dl className={styles.summary}>
        <dt>{isMixed(journal) ? t('averageOf', { market: t(journal.market) }) : t('average')}</dt><dd>{journal.average === null ? t('noPrice') : percent(journal.average)}</dd>
        {journal.index && <><dt>{journal.index.name}</dt><dd>{percent(journal.index.change)}</dd></>}
    </dl>;
}

function Album({ journals, blocked, onWear }: {
    journals: ExpeditionJournalView[];
    blocked: (build: SavedScreenerBuild) => boolean;
    onWear: (build: SavedScreenerBuild) => void;
}) {
    const t = useTranslations('expedition');
    const [read, setRead] = useState<number | null>(null);
    if (!journals.length) return <p>{t('noJournals')}</p>;
    const compared = journals.flatMap(({ average, index }) => average === null || !index ? [] : [{ average, index: index.change }]);
    const widest = Math.max(...compared.flatMap(({ average, index }) => [Math.abs(average), Math.abs(index)]));
    return <>
    {compared.length > 0 && <p className={styles.build}><strong>{t('albumBetter', { total: compared.length, better: compared.filter(({ average, index }) => average > index).length })}</strong><span>{t('albumSame', { days: EXPEDITION_DAYS })}</span></p>}
    <ul className={styles.album}>{journals.map(journal => {
        const reading = journal.id === read, Chevron = reading ? ChevronUp : ChevronDown;
        const drops = !!journal.build && blocked(journal.build);
        return <li key={journal.id}>
            <div className={styles.entry}>
                <button type="button" aria-expanded={reading} onClick={() => setRead(reading ? null : journal.id)}>
                    <strong>{t('journalTitle', { number: journal.number })}</strong><small>{journal.name}</small><Chevron size={18} aria-hidden="true" />
                </button>
                <Changes widest={widest} rows={[
                    { market: journal.market, ticker: 'expedition', name: isMixed(journal) ? t(journal.market) : t('short'), change: journal.average },
                    ...journal.index ? [{ market: journal.market, ticker: 'index', name: journal.index.name, change: journal.index.change }] : [],
                ]} />
            </div>
            {reading && <div ref={showFromRow} className={styles.journal}>
                <Changes rows={journal.rows} />
                <Conditions conditions={journal.conditions} />
                {!journal.build ? <p>{t('cannotWear')}</p> : drops && <p>{t('wearDrops')}</p>}
                {journal.build && <button type="button" className={land.pixelButton} disabled={drops} onClick={() => onWear(journal.build!)}>{t('wear')}</button>}
            </div>}
        </li>;
    })}</ul>
    <p className={styles.quiet}>{t('caution')}</p>
    </>;
}

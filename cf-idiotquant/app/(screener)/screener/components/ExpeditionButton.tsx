'use client';

import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ChevronDown, ChevronUp, Undo2 } from 'lucide-react';
import { updateAttendance } from '@/components/attendance';
import { useMobilePageHeader, useMobileViewport } from '@/components/mobile-page-header';
import { attendanceLevel, type AttendanceLevel } from '@/lib/attendance';
import { averageChange, EXPEDITION_DAYS, EXPEDITION_XP } from '@/lib/expedition';
import type { ExpeditionJournalView, ExpeditionState, ExpeditionTripView } from '@/lib/expeditionView';
import { useClientQuery } from '@/lib/utils/clientQuery';
import { readDiscoveryCode, recipeNodes, recipePoints, type DiscoveryRecipe } from '../discovery';
import { gearedImage, heroImage, swordImage } from '../land/images';
import type { HeroGear } from '../land/heroes';
import { heroStance, heroSword, type HeroForm } from '../land/skills';
import { SCREENER_BUILD_GENERATION, type SavedScreenerBuild } from '../savedBuild';
import { useRecipeText } from './useRecipeText';
import { Changes, percent } from './Changes';
import { Ground, Road, type Traveler } from './ExpeditionRoad';
import { MailingPage, type MailingSettings } from './MailingPage';
import { Conditions, PastTrip } from './PastTrip';
import { WoodSheet, showFromRow } from './WoodSheet';
import { useDiscoveryText } from './DiscoveryEditor';
import { filling, TimeBar } from './TimeBar';
import { moreJournalXp } from '../land/relicEffects';
import { durationText, useForge, usePastWait } from './useForge';
import { useHydrated } from './useHydrated';
import screenerStyles from '../screener.module.css';
import land from './land.module.css';
import styles from './expedition.module.css';

type View = { kind: 'now' } | { kind: 'past' } | { kind: 'mail' } | { kind: 'album' } | { kind: 'journal'; id: number };
type Tab = 'now' | 'album' | 'mail';
type Destination = 'past' | 'future';
type Answer = { state?: ExpeditionState; attendance?: { xp: number; gained: number }; error?: string };

const loadExpedition = async (signal: AbortSignal) => {
    const response = await fetch('/api/user/expedition', { signal, cache: 'no-store' });
    if (!response.ok) throw new Error('expedition_unavailable');
    return (await response.json() as { state: ExpeditionState }).state;
};
const geared = (recipe: DiscoveryRecipe, gear: HeroGear) => gearedImage(heroStance(recipeNodes(recipe)).form, gear);
const portraitOf = ({ form, build }: { form: string; build: SavedScreenerBuild | null }, gear: HeroGear) => {
    const recipe = build && readDiscoveryCode(build.code)?.recipe;
    return recipe ? geared(recipe, gear) : heroImage(form as HeroForm);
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
    wearing: { blocked: (build: SavedScreenerBuild) => boolean; wear: (build: SavedScreenerBuild) => void };
    initialOpen: 'now' | 'mail' | null;
    onSettled: () => void;
}) {
    const t = useTranslations('expedition');
    const hydrated = useHydrated(), header = useMobilePageHeader(), mobile = useMobileViewport();
    const { name: buildName, conditions } = useRecipeText(country, recipe);
    const { result, retry } = useClientQuery(userId ? loadExpedition : null, userId ?? '');
    const { forge, leavePast } = useForge(userId), gear = forge?.gear ?? {}, past = usePastWait(forge), journalXp = EXPEDITION_XP + moreJournalXp(forge?.relics);
    const words = useDiscoveryText(), pastAgain = past.wait > 0 ? t('past.again', { time: durationText(words, past.wait) }) : null, filled = filling(past.share);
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
    const headline = trip && (trip.home ? t('homeTitle') : trip.day ? t('dayTitle', { day: trip.day }) : t('justLeft'));
    const journal = view.kind === 'journal' ? journals.find(item => item.id === view.id) : undefined;
    const sword = () => swordImage(heroSword(attendance?.level ?? 1).level);
    const traveler = (portrait: string): Traveler => ({ portrait, sword: sword() });
    const empty = recipePoints(recipe) === 0, pastOpen = build.view !== 'US', destination = pastOpen ? chosen : 'future';
    const awake = empty ? t('past.empty') : !pastOpen ? t('past.onlyKr') : blocked ? t('past.blocked') : null;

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
    const wear = (item: SavedScreenerBuild) => { wearing.wear(item); close(); };

    const now = (): { title: string; body: ReactNode; footer?: ReactNode } => {
        if (!userId) return {
            title: t('prepare'), body: <Prepare traveler={traveler(geared(recipe, gear))} buildName={buildName} />,
            footer: <Link className={`${land.pixelButton} ${land.primary} ${styles.link}`} href={`/login?${new URLSearchParams({ callbackUrl: '/screener?expedition=1' })}`}>{t('signIn')}</Link>,
        };
        if (!state) return {
            title: t('short'), body: result?.error ? <p role="alert">{t('loadFailed')}</p> : <p role="status">{t('loading')}</p>,
            footer: result?.error ? <button type="button" className={`${land.pixelButton} ${land.primary}`} onClick={retry}>{t('reload')}</button> : undefined,
        };
        if (trip?.home) return {
            title: t('homeTitle'), body: <Returned trip={trip} traveler={traveler(portraitOf(trip, gear))} attendance={attendance} xp={journalXp} />,
            footer: <button type="button" className={`${land.pixelButton} ${land.primary}`} disabled={pending} onClick={() => void receive()}>{t(pending ? 'receiving' : 'receive')}</button>,
        };
        if (trip) return {
            title: headline!, body: <Away key={trip.day} trip={trip} traveler={traveler(portraitOf(trip, gear))} />,
            footer: <button type="button" className={`${land.pixelButton} ${styles.traveler} ${pastAgain ? filled.className : ''}`} style={filled.style} disabled={!!awake || !!pastAgain} onClick={goPast}>
                <i aria-hidden="true"><img alt="" src={geared(recipe, gear)} /></i><span>{t('past.past')}<small>{awake ?? pastAgain ?? t('past.atCastle')}</small></span>{!awake && !pastAgain && <em>{t('past.practice')}</em>}
            </button>,
        };
        return {
            title: t(empty ? 'prepare' : 'past.choose'), body: <>
                {empty ? <p>{t('empty')}</p> : <Destinations xp={journalXp} chosen={destination} pastOpen={pastOpen} pastWait={pastAgain && <TimeBar share={past.share} />} traveler={traveler(geared(recipe, gear))} onChoose={setChosen} />}
                <div className={styles.build}><span>{t('wearing')}</span><strong>{buildName}</strong><Conditions conditions={conditions} /></div>
            </>,
            footer: destination === 'past' && pastAgain && !empty ? <button type="button" className={`${land.pixelButton} ${land.primary} ${filled.className}`} style={filled.style} disabled>{pastAgain}</button>
                : <button type="button" className={`${land.pixelButton} ${land.primary}`} disabled={pending || blocked || empty} onClick={() => destination === 'past' ? goPast() : void depart()}>{t(pending ? 'sending' : `past.leave.${destination}`)}</button>,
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
            title: t('mailTitle'), tab: 'mail',
            body: <MailingPage signedIn={!!userId} settings={mailing.settings} buildSaved={mailing.buildSaved} onSettings={mailing.onSettings} onReload={mailing.onReload}
                confirmToken={confirmToken} onConfirmed={() => { setConfirmToken(null); onSettled(); }} />,
        };
        if (view.kind === 'album') return { title: t('tabs.album'), tab: 'album', body: <Album journals={journals} blocked={wearing.blocked} onWear={wear} /> };
        return { ...now(), tab: 'now' };
    };
    const travelling = open && view.kind === 'past', shown = hydrated && open && !travelling ? page() : null;

    return <>
        <button type="button" className={screenerStyles.expeditionToggle} data-home={trip?.home || undefined} aria-haspopup="dialog" aria-expanded={open}
            aria-label={`${t('open')}${headline ? ` · ${headline}` : ''}`} onClick={() => setOpen(true)}>
            <span className={screenerStyles.toolIcon}><Tent /></span>
            <span className={screenerStyles.toolLabel}>{t('short')}</span>
            {trip?.home && <em aria-hidden="true">!</em>}
        </button>
        {header?.infoTarget && (trip || !mobile) && createPortal(<button type="button" data-land-trip className={screenerStyles.tripCell} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
            <small>{headline ?? t('short')}</small>
            {trip && !trip.home ? <span className={screenerStyles.tripDays} role="img" aria-label={t('remaining', { days: trip.days - trip.day })}>{Array.from({ length: trip.days }, (_, day) => <i key={day} data-gone={day < trip.day || undefined} />)}</span>
                : <span>{t(trip ? 'receive' : 'prepare')}</span>}
        </button>, header.infoTarget)}
        {travelling && <PastTrip code={build.code} buildName={buildName} conditions={conditions} hero={geared(recipe, gear)} sword={sword()} onLeave={leavePast} onClose={close} onFinish={() => show({ kind: 'now' })} />}
        {shown && <WoodSheet tall={!!userId} tabsBeside={!!shown.tab} label={shown.title} closeLabel={t('close')} onClose={close} footer={shown.footer}
            tabs={shown.tab && <div role="tablist" className={land.sheetTabs}>
                {(userId ? ['now', 'album', 'mail'] as const : ['now', 'mail'] as const).map(tab => <button key={tab} type="button" role="tab" aria-selected={tab === shown.tab} onClick={() => show({ kind: tab })}>{t(`tabs.${tab}`)}</button>)}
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
        <p>{t('explain')} <strong>{t('returns', { days: EXPEDITION_DAYS })}</strong></p>
    </>;
}

function Destinations({ xp, chosen, pastOpen, pastWait, traveler, onChoose }: { xp: number; chosen: Destination; pastOpen: boolean; pastWait: ReactNode; traveler: Traveler; onChoose: (destination: Destination) => void }) {
    const t = useTranslations('expedition');
    const places = [
        { to: 'past', terrain: 'desert', text: t(pastOpen ? 'past.pastText' : 'past.onlyKr'), reward: t('past.practice'), wait: pastOpen && pastWait },
        { to: 'future', terrain: 'grass', text: t('past.futureText', { days: EXPEDITION_DAYS }), reward: t('xp', { xp }), wait: null },
    ] as const;
    return <div role="group" aria-label={t('past.choose')} className={styles.places}>{places.map(({ to, terrain, text, reward, wait }) =>
        <button key={to} type="button" className={styles.place} aria-pressed={chosen === to} disabled={to === 'past' && !pastOpen} onClick={() => onChoose(to)}>
            <Ground terrain={terrain} lit={chosen === to} traveler={chosen === to ? traveler : undefined} />
            <strong>{t(`past.${to}`)}</strong><small>{text}</small>{wait ? <span className={styles.again}>{wait}</span> : <em>{reward}</em>}
        </button>)}</div>;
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

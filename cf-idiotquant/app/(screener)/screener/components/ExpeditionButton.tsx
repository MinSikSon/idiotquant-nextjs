'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ChevronLeft, ChevronRight, Tent } from 'lucide-react';
import { updateAttendance } from '@/components/attendance';
import { attendanceLevel, type AttendanceLevel } from '@/lib/attendance';
import { EXPEDITION_DAYS } from '@/lib/expedition';
import type { ExpeditionJournalView, ExpeditionState, ExpeditionTripView } from '@/lib/expeditionView';
import { useClientQuery } from '@/lib/utils/clientQuery';
import { readDiscoveryCode, recipeNodes, recipePoints, type DiscoveryRecipe } from '../discovery';
import { gearedImage, heroImage, swordImage } from '../land/images';
import { heroGear, heroSkills, heroStance, heroSword, type HeroForm } from '../land/skills';
import { SCREENER_BUILD_GENERATION, type SavedScreenerBuild } from '../savedBuild';
import { useRecipeText } from './useRecipeText';
import { MailingPage, subscribedTo, type MailingSettings } from './MailingPage';
import { WoodSheet } from './WoodSheet';
import screenerStyles from '../screener.module.css';
import land from './land.module.css';
import styles from './expedition.module.css';

type View = { kind: 'now' } | { kind: 'mail' } | { kind: 'album' } | { kind: 'journal'; id: number; fresh?: boolean } | { kind: 'grown'; xp: number; gained: number };
type Answer = { state?: ExpeditionState; attendance?: { xp: number; gained: number }; error?: string };

const loadExpedition = async (signal: AbortSignal) => {
    const response = await fetch('/api/user/expedition', { signal, cache: 'no-store' });
    if (!response.ok) throw new Error('expedition_unavailable');
    return (await response.json() as { state: ExpeditionState }).state;
};
const percent = (change: number) => `${change > 0 ? '+' : change < 0 ? '−' : ''}${Math.abs(change * 100).toFixed(1)}%`;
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
    const mailText = useTranslations('mailingSettings');
    const { name: buildName } = useRecipeText(country, recipe);
    const { result, retry } = useClientQuery(userId ? loadExpedition : null, userId ?? '');
    const [updated, setUpdated] = useState<{ userId: string; state: ExpeditionState }>();
    const [open, setOpen] = useState(!!initialOpen);
    const [view, setView] = useState<View>({ kind: initialOpen ?? 'now' });
    const [confirmToken, setConfirmToken] = useState(mailing.confirmToken);
    const [pending, setPending] = useState(false);
    const [grown, setGrown] = useState<{ xp: number; gained: number }>();
    const [error, setError] = useState<string | null>(null);
    const state = updated && updated.userId === userId ? updated.state : result?.data;
    const trip = state?.trip ?? null, journals = state?.journals ?? [];
    const journal = view.kind === 'journal' ? journals.find(item => item.id === view.id) : undefined;
    const sword = swordImageFor(attendance);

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
    const depart = () => ask({ action: 'depart', ...build, generation: SCREENER_BUILD_GENERATION }, () => onDeparted(build));
    const receive = () => ask({ action: 'receive' }, ({ state: next, attendance: grown }) => {
        if (!grown || !next) return;
        updateAttendance(userId!, grown.xp);
        setView({ kind: 'journal', id: next.journals[0].id, fresh: true });
        setGrown(grown);
    });
    const wear = async (item: SavedScreenerBuild) => {
        setPending(true);
        const worn = await wearing.wear(item);
        setPending(false);
        if (worn) close(); else setError(t('wearFailed'));
    };

    const page = (): { title: string; body: ReactNode; footer?: ReactNode } => {
        if (view.kind === 'mail') return {
            title: mailText('title'), body: <>
                <button type="button" className={land.back} onClick={() => show({ kind: 'now' })}><ChevronLeft size={20} aria-hidden="true" />{t('back')}</button>
                <MailingPage signedIn={!!userId} settings={mailing.settings} buildSaved={mailing.buildSaved} onSettings={mailing.onSettings} onReload={mailing.onReload}
                    confirmToken={confirmToken} onConfirmed={() => { setConfirmToken(null); onSettled(); }} />
            </>,
        };
        if (!userId) return {
            title: t('prepare'), body: <Prepare portrait={geared(recipe)} sword={sword} buildName={buildName} />,
            footer: <Link className={`${land.pixelButton} ${land.primary} ${styles.link}`} href={`/login?${new URLSearchParams({ callbackUrl: '/screener?expedition=1' })}`}>{t('signIn')}</Link>,
        };
        if (view.kind === 'grown') return {
            title: t('grown'), body: <Grown portrait={geared(recipe)} sword={swordImageFor(attendanceLevel(view.xp))} {...view} />,
            footer: <button type="button" className={`${land.pixelButton} ${land.primary}`} onClick={close}>{t('done')}</button>,
        };
        if (journal) return {
            title: t('journalTitle', { number: journal.number }),
            body: <Journal journal={journal} back={view.kind === 'journal' && !view.fresh ? () => show({ kind: 'album' }) : undefined}
                cost={journal.build && wearing.needsReset(journal.build) ? wearing.resetsLeft ?? 0 : null} />,
            footer: view.kind === 'journal' && view.fresh && grown
                ? <button type="button" className={`${land.pixelButton} ${land.primary}`} onClick={() => show({ kind: 'grown', ...grown })}>{t('read')}</button>
                : journal.build && <button type="button" className={`${land.pixelButton} ${land.primary}`} onClick={() => void wear(journal.build!)}
                    disabled={pending || (wearing.needsReset(journal.build) && !wearing.resetsLeft)}>{t('wear')}</button>,
        };
        if (view.kind === 'album') return { title: t('album'), body: <Album journals={journals} onBack={() => show({ kind: 'now' })} onOpen={id => show({ kind: 'journal', id })} /> };
        const { settings } = mailing, subscribed = subscribedTo(settings);
        const mail = <button type="button" className={styles.row} onClick={() => show({ kind: 'mail' })}>
            <span><strong>{t(subscribed ? 'mailOn' : 'mailOff')}</strong>{subscribed ? <small>{settings!.recipient}</small> : settings?.pendingRecipient && <small>{mailText('pending')}</small>}</span>
            <ChevronRight size={18} aria-hidden="true" />
        </button>;
        if (!state) return {
            title: t('short'), body: result?.error ? <><p role="alert">{t('loadFailed')}</p>{mail}</> : <p role="status">{t('loading')}</p>,
            footer: result?.error ? <button type="button" className={`${land.pixelButton} ${land.primary}`} onClick={retry}>{t('reload')}</button> : undefined,
        };
        const album = journals.length > 0 && <button type="button" className={styles.row} onClick={() => show({ kind: 'album' })}>{t('album')}<b>{journals[0].number}</b><ChevronRight size={18} aria-hidden="true" /></button>;
        if (trip?.home) return {
            title: t('homeTitle'), body: <><Portrait src={portraitOf(trip)} sword={sword} /><p>{t('homeText', { count: trip.picks.length })}</p>{mail}{album}</>,
            footer: <button type="button" className={`${land.pixelButton} ${land.primary}`} disabled={pending} onClick={() => void receive()}>{t(pending ? 'receiving' : 'receive')}</button>,
        };
        if (trip) return { title: trip.day ? t('dayTitle', { day: trip.day }) : t('justLeft'), body: <><Away trip={trip} sword={sword} />{mail}{album}</> };
        const empty = recipePoints(recipe) === 0;
        return {
            title: t('prepare'), body: <><Prepare portrait={geared(recipe)} sword={sword} buildName={buildName} />{empty && <p>{t('empty')}</p>}{mail}{album}</>,
            footer: <button type="button" className={`${land.pixelButton} ${land.primary}`} disabled={pending || blocked || empty} onClick={() => void depart()}>{t(pending ? 'sending' : 'send')}</button>,
        };
    };
    const shown = open ? page() : null;
    const badge = trip && (trip.home ? '!' : `${trip.day}/${trip.days}`);

    return <>
        <button type="button" className={screenerStyles.expeditionToggle} data-home={trip?.home || undefined} aria-haspopup="dialog" aria-expanded={open}
            aria-label={`${t('open')}${trip ? ` · ${trip.home ? t('homeTitle') : trip.day ? t('dayTitle', { day: trip.day }) : t('justLeft')}` : ''}`} onClick={() => setOpen(true)}>
            <span className={screenerStyles.toolIcon}><Tent size={24} strokeWidth={2} aria-hidden="true" /></span>
            <span className={screenerStyles.toolLabel}>{t('short')}</span>
            {badge && <em aria-hidden="true">{badge}</em>}
        </button>
        {shown && <WoodSheet label={shown.title} closeLabel={t('close')} onClose={close} footer={shown.footer}>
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

function Away({ trip, sword }: { trip: ExpeditionTripView; sword: () => string }) {
    const t = useTranslations('expedition');
    return <>
        <Portrait src={portraitOf(trip)} sword={sword} />
        <p className={styles.quiet}>{t('left', { days: trip.days - trip.day })}</p>
        {trip.letters.length ? <ol className={styles.letters}>{trip.letters.toReversed().map(letter => <li key={letter.day}>
            <small>{t('letterDay', { day: letter.day })}</small><strong>{letter.title}</strong><span>{letter.text}</span>
        </li>)}</ol> : <p>{t('noLetters')}</p>}
        <h3 className={styles.heading}>{t('watching')}<small>{t('since')}</small></h3>
        <Changes rows={trip.picks} />
    </>;
}

function Changes({ rows }: { rows: { market: string; ticker: string; name: string; change: number | null; out?: boolean }[] }) {
    const t = useTranslations('expedition');
    const widest = Math.max(.01, ...rows.map(row => Math.abs(row.change ?? 0)));
    return <ul className={styles.changes}>{rows.map(row => <li key={`${row.market}:${row.ticker}`}>
        <span>{row.name}{row.out && <small>{t('outNow')}</small>}</span>
        <i aria-hidden="true">{row.change !== null && <u data-down={row.change < 0 || undefined} style={{ width: `${Math.abs(row.change) / widest * 50}%` }} />}</i>
        <b>{row.change === null ? t('noPrice') : percent(row.change)}</b>
    </li>)}</ul>;
}

function Journal({ journal, back, cost }: { journal: ExpeditionJournalView; back?: () => void; cost: number | null }) {
    const t = useTranslations('expedition');
    const mixed = journal.rows.some(row => row.market !== journal.market);
    return <>
        {back && <button type="button" className={land.back} onClick={back}><ChevronLeft size={20} aria-hidden="true" />{t('album')}</button>}
        <p className={styles.build}><span>{t('wore')}</span><strong>{journal.name}</strong></p>
        <Changes rows={journal.rows} />
        <dl className={styles.summary}>
            <dt>{mixed ? t('averageOf', { market: t(journal.market) }) : t('average')}</dt><dd>{journal.average === null ? t('noPrice') : percent(journal.average)}</dd>
            {journal.index && <><dt>{journal.index.name}</dt><dd>{percent(journal.index.change)}</dd></>}
        </dl>
        <p className={styles.quiet}>{t('caution')}</p>
        {back && <>
            {journal.conditions.length > 0 && <ul className={styles.conditions}>{journal.conditions.map(condition => <li key={condition}>{condition}</li>)}</ul>}
            {!journal.build ? <p>{t('cannotWear')}</p> : cost !== null && <p>{t('wearCost', { left: cost })}</p>}
        </>}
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

function Album({ journals, onBack, onOpen }: { journals: ExpeditionJournalView[]; onBack: () => void; onOpen: (id: number) => void }) {
    const t = useTranslations('expedition');
    return <>
        <button type="button" className={land.back} onClick={onBack}><ChevronLeft size={20} aria-hidden="true" />{t('back')}</button>
        <ul className={styles.album}>{journals.map(journal => <li key={journal.id}><button type="button" className={styles.row} onClick={() => onOpen(journal.id)}>
            <img alt="" src={portraitOf(journal)} />
            <span><strong>{t('journalTitle', { number: journal.number })}</strong><small>{journal.name}</small></span>
            <b>{journal.average === null ? t('noPrice') : percent(journal.average)}</b><ChevronRight size={18} aria-hidden="true" />
        </button></li>)}</ul>
    </>;
}

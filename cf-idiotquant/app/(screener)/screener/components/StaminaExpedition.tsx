'use client';

import { type CSSProperties, useEffect, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { BOSS_FLOOR, FLOORS, LOCATIONS, STAMINA_RECOVERY_MS, exploreDungeon, floorWinChance, floorsGold, goldAfterLoss, hitDamage, type ExpeditionLocation, type Floor, type StaminaExpeditionState } from '@/lib/staminaExpedition';
import { foeImage, slashImage, whetstoneImage } from '../land/images';
import { foeWidth } from '../land/foes';
import { BattleTable, type CardReveal } from './BattleTable';
import { Hero, type Traveler } from './ExpeditionRoad';
import { durationText } from './useForge';
import { useDiscoveryText } from './DiscoveryEditor';
import type { useStaminaExpedition } from './useStaminaExpedition';
import land from './land.module.css';
import styles from './battle.module.css';

const locations = Object.keys(LOCATIONS) as ExpeditionLocation[];
const PLAIN_FLOOR: Floor = 2;
const ERRORS = ['stamina', 'gold', 'sword_changed', 'exploring', 'request_conflict', 'busy', 'unavailable'] as const;

export function useExpeditionFailure(error: string | undefined) {
    const t = useTranslations('expedition.stamina');
    const key = ERRORS.find(code => code === error);
    return key ? t(`errors.${key}`) : error;
}

function useRecovery(state: StaminaExpeditionState | undefined) {
    const [clock, setClock] = useState<{ source: number; now: number }>();
    useEffect(() => {
        if (!state?.nextRecoveryAt) return;
        const started = performance.now();
        const timer = window.setInterval(() => {
            setClock({ source: state.now, now: state.now + performance.now() - started });
        }, 1000);
        return () => window.clearInterval(timer);
    }, [state]);
    if (!state) return { hp: 0, wait: 0 };
    const now = clock?.source === state.now ? clock.now : state.now;
    const recovery = state.nextRecoveryAt;
    if (!recovery) return { hp: state.hp, wait: 0 };
    const healed = Math.max(0, Math.floor((now - recovery) / STAMINA_RECOVERY_MS) + 1);
    const hp = Math.min(state.maxHp, state.hp + healed);
    return { hp, wait: hp === state.maxHp ? 0 : recovery + healed * STAMINA_RECOVERY_MS - now };
}

type Expedition = ReturnType<typeof useStaminaExpedition>;

function Whetstones({ count }: { count: number | string }) {
    const words = useDiscoveryText();
    return <span className={styles.stones}><img alt={words('forge.whetstone')} src={whetstoneImage()} />{count}</span>;
}

function useDungeon({ state, run, battle, result }: Expedition, reveal: CardReveal) {
    const { hp, wait } = useRecovery(state);
    const explored = run && state ? exploreDungeon(run, state.sword) : undefined;
    const location = run?.location ?? (result?.kind === 'expedition' ? result.location : undefined);
    const unseen = reveal.revealing && location ? hitDamage(location, reveal.hidden) : 0;
    const shownHp = Math.min(state?.maxHp ?? 0, Math.max(0, hp - (explored?.damage ?? 0)) + unseen);
    const cleared = reveal.revealing && battle ? battle.floor : explored?.cleared ?? 0;
    return { hp: shownHp, wait, explored, cleared, next: Math.min(cleared, BOSS_FLOOR) as Floor };
}

export function StaminaLeft({ reveal, ...expedition }: Expedition & { reveal: CardReveal }) {
    const { hp } = useDungeon(expedition, reveal);
    return <>{hp} / {expedition.state?.maxHp}</>;
}

export function StaminaExpedition({ reveal, traveler, winner, location, onLocation, children, ...expedition }: Expedition & {
    reveal: CardReveal;
    traveler: Traveler;
    winner: Traveler;
    location: ExpeditionLocation;
    onLocation: (location: ExpeditionLocation) => void;
    children: ReactNode;
}) {
    const t = useTranslations('expedition.stamina');
    const words = useDiscoveryText();
    const { state, result, error, loading, pending, run, battle, reload } = expedition;
    const [earlier, setEarlier] = useState(result);
    const { hp, wait, explored, cleared, next } = useDungeon(expedition, reveal);
    const failure = useExpeditionFailure(error);
    if (!state) return <>
        <p role={failure ? 'alert' : 'status'}>{failure ?? t('loading')}</p>
        {!loading && <button type="button" className={land.pixelButton} onClick={reload}>{t('reload')}</button>}
        {children}
    </>;

    const place = LOCATIONS[location];
    const played = !pending && result !== earlier && result?.kind === 'expedition' && result.location === location ? result : undefined;
    const fought = battle && (run || played) ? battle : undefined;
    const outcome = reveal.revealing ? undefined : played, turn = fought && reveal.revealing ? reveal.cards.length : 0;
    const beaten = fought && run && !reveal.revealing ? fought : undefined;
    const floor = fought?.floor ?? next, passed = outcome && fought ? outcome.cleared : cleared;
    const gold = state.gold - (reveal.revealing && result?.kind === 'expedition' ? result.gold : 0);
    const isBoss = outcome?.cleared === FLOORS.length;
    const title = outcome && t(outcome.choice === 'safe' ? 'safeResult' : isBoss ? 'bossWon' : outcome.won ? 'left' : 'lost');
    const ending = beaten || outcome?.won && fought ? 'won' : outcome && (outcome.won === false ? 'lost' : 'safe');
    const damage = beaten ? hitDamage(location, beaten.cards) : 0;

    return <>
        <div className={styles.vitals}>
            <strong>Lv.{state.level}</strong>
            <div className={styles.hp}><i style={{ width: `${hp / state.maxHp * 100}%` }} /><b>{t('hp', { hp, max: state.maxHp })}</b></div>
            <Whetstones count={gold} />
            <small>{wait > 0 ? t('recovery', { time: durationText(words, wait) }) : t(hp < state.maxHp ? 'recoverLater' : 'full')}</small>
            <small>{t('dailyXp', { xp: state.dailyXp, limit: state.dailyXpLimit })}</small>
        </div>
        <div className={styles.field} data-place={location} data-fighting={pending && !turn || undefined} data-turn={turn ? reveal.cards[turn - 1] : undefined} data-result={ending} style={{ '--foe': foeWidth(location) } as CSSProperties}>
            <b>{run || fought ? t('placeFloor', { place: t(`spots.${location}`), floor: t(`floors.${floor}`) }) : t(`places.${location}`)}</b>
            <div key={`hero${turn}`} className={styles.fighter}><Hero {...traveler} /></div>
            {ending === 'won' && <div className={`${styles.fighter} ${styles.winner}`}><Hero {...winner} /></div>}
            <img key={`foe${turn}`} alt="" className={styles.foe} src={foeImage(location, floor)} />
            {(turn > 0 || ending === 'won' || ending === 'lost') && <img key={`slash${turn}`} alt="" className={styles.slash} src={slashImage()} />}
            <b>{t(`foes.${location}.${floor}`)}</b>
            <div role="status">{beaten && <div className={styles.banner}>
                <strong>{t(damage ? 'won' : 'unhurt')}</strong><p>{damage ? t('hurt', { hp: damage }) : t('sameHp')}</p>
            </div>}{outcome && <div className={styles.banner}>
                <strong>{title}</strong>
                <p>{outcome.gold > 0 && <Whetstones count={`+${outcome.gold}`} />}
                    {outcome.xp > 0 && <span>{t('gainedXp', { xp: outcome.xp })}</span>}
                    {outcome.logs > 0 && <span>{t('gainedLogs', { count: outcome.logs })}</span>}</p>
                {outcome.levelsGained > 0 && <p>{t('levelUp', { level: state.level })}</p>}
            </div>}</div>
        </div>
        {!run && !fought && <ul className={styles.places}>{locations.map(id => <li key={id}>
            <button type="button" aria-pressed={id === location} aria-label={t('destinationOption', { place: t(`places.${id}`), hp: LOCATIONS[id].hit })} data-far={hp < LOCATIONS[id].hit || undefined} disabled={pending} onClick={() => onLocation(id)}>
                <img alt="" src={foeImage(id, PLAIN_FLOOR)} /><span>{t(`spots.${id}`)}</span><b>♥ −{LOCATIONS[id].hit}</b>
            </button>
        </li>)}</ul>}
        <ol className={styles.floors}>{FLOORS.map(id => {
            const chance = floorWinChance(location, id, state.sword);
            return <li key={id} data-done={id < passed || undefined} aria-current={run && !outcome && id === next ? 'step' : undefined}>
                <span>{t(`floors.${id}`)}</span>
                {id < passed ? <b>{t('cleared')}</b> : <><Whetstones count={`+${place.floorGold[id]}`} /><small data-tone={chance >= 80 ? 'good' : chance >= 50 ? 'mid' : 'bad'}>{chance}%</small></>}
            </li>;
        })}</ol>
        {fought && !beaten ? <BattleTable location={location} chance={floorWinChance(location, fought.floor, state.sword)} reveal={reveal} won={outcome?.won ?? undefined} onLeave={() => setEarlier(result)} />
            : explored ? <p className={styles.bag}><span>{t(explored.over ? 'notSaved' : 'keepAfterLoss', { count: goldAfterLoss(explored.gold) })}</span>{!explored.over && <b>{t('bag')} <Whetstones count={explored.gold} /></b>}</p>
            : <p className={styles.note}>{hp < place.hit ? t('lowHp', { hp: place.hit }) : t('rule', { hp: place.hit })}{place.logs > 0 && ` ${t('loot', { count: place.logs })}`}</p>}
        {children}
    </>;
}

export function BattleActions({ reveal, location, ...expedition }: Expedition & { reveal: CardReveal; location: ExpeditionLocation }) {
    const t = useTranslations('expedition.stamina');
    const { state, run, error, loading, pending, unsaved, scout, fight, leave } = expedition;
    const { hp, explored, cleared, next } = useDungeon(expedition, reveal);
    const failure = useExpeditionFailure(error);
    if (!state) return null;
    const { cost, safeGold, hit } = LOCATIONS[location], busy = pending || loading || reveal.revealing;
    const primary = `${land.pixelButton} ${land.primary}`;
    const buttons = () => {
        if (run && !busy && (unsaved || explored?.over)) return <button type="button" className={primary} onClick={leave}>{t('saveAgain')}</button>;
        if (run || reveal.revealing) return <>
            <button type="button" className={land.pixelButton} disabled={busy} onClick={leave}>{t('leave')}<Whetstones count={floorsGold(location, cleared)} /></button>
            <button type="button" className={primary} disabled={busy || hp < hit} onClick={() => fight(location)}>{t(next === BOSS_FLOOR ? 'fightBoss' : 'goDeeper', { floor: t(`floors.${next}`) })}<span>{t('odds')} {floorWinChance(location, next, state.sword)}%</span></button>
        </>;
        return <>
            <button type="button" className={land.pixelButton} disabled={busy || hp < cost} onClick={() => scout(location)}>{t('safe')}<span><Whetstones count={safeGold} /> ♥ −{cost}</span></button>
            <button type="button" className={primary} disabled={busy || hp < hit} onClick={() => fight(location)}>{t('enter')}<span>{t('odds')} {floorWinChance(location, 0, state.sword)}%</span></button>
        </>;
    };
    return <>
        {failure && <p role="alert" className={styles.failure}>{failure}</p>}
        {run && !busy && !explored?.over && hp < hit && <p className={styles.failure}>{t('lowHp', { hp: hit })}</p>}
        <div className={styles.actions}>{buttons()}</div>
    </>;
}
